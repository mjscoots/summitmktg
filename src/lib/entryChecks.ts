import { supabase } from '@/integrations/supabase/client';
import { createUserResource } from '@/lib/userResource';

/**
 * The checks every signed-in page waits on before it shows: account access, paperwork,
 * the first path and the Summer Checklist. They do not depend on each other, so they all
 * start together the moment the session is known, and each result is kept in this tab's
 * memory so moving between pages does not ask again. What each check decides, and where a
 * failing check sends the person, lives in the gates that read these, not here.
 */

const RECHECK_MS = 10_000;

// ---------- Account access ----------

export interface AccessState {
  archived: boolean;
  alumni: boolean;
  approved: boolean;
  has_role: boolean;
  in_reset: boolean;
  reset_reason: string | null;
  request_status: string | null;
}

/** Read once per sign-in. A failed read is not kept, so the next page asks again. */
export const accessStateResource = createUserResource<AccessState>(async () => {
  const { data, error } = await supabase.rpc('get_my_access_state');
  if (error || !data) throw error ?? new Error('No access state');
  return data as unknown as AccessState;
}, Number.POSITIVE_INFINITY);

// ---------- First path ----------

export interface DayOneItem {
  position: number;
  video_id: string;
  title: string;
  category: string | null;
  video_url: string | null;
  done: boolean;
}

export interface RecruitGateState {
  locked: boolean;
  is_recruit: boolean;
  items: DayOneItem[];
  total: number;
  done: number;
  minutes: number;
}

export const EMPTY_RECRUIT_GATE: RecruitGateState = { locked: false, is_recruit: false, items: [], total: 0, done: 0, minutes: 0 };

/** Shown from memory at once and read again quietly when the copy is more than a few seconds old. */
export const recruitGateResource = createUserResource<RecruitGateState>(async () => {
  const { data, error } = await (supabase as any).rpc('recruit_gate_state');
  if (error) throw error;
  const next = (data || EMPTY_RECRUIT_GATE) as RecruitGateState;
  return { ...EMPTY_RECRUIT_GATE, ...next, items: next.items || [] };
}, RECHECK_MS);

// ---------- Summer Checklist ----------

export interface BootcampProgress {
  id: string;
  user_id: string;
  phase_1_complete: boolean;
  phase_2_complete: boolean;
  phase_3_complete: boolean;
  bootcamp_completed: boolean;
  bootcamp_completed_at: string | null;
  sunblock_video_url: string | null;
  motivation_video_url: string | null;
  final_commitment_video_url: string | null;
  phase_2_video_url: string | null;
  phase_3_video_url: string | null;
  agreement_start_date: string | null;
  agreement_end_date: string | null;
  commitment_start_date: string | null;
  commitment_end_date: string | null;
  signature_name: string | null;
  signature_data: string | null;
  bootcamp_exempt: boolean;
}

export interface BootcampDeadlineInfo {
  deadlineHours: number;
  accountCreatedAt: string | null;
  deadlineAt: Date | null;
  hoursRemaining: number | null;
  isOverdue: boolean;
}

export interface BootcampCheck {
  /** The saved roles say manager, admin or owner: never behind the checklist. */
  bypassByRole: boolean;
  globalRequired: boolean;
  skipAllowed: boolean;
  deadlineInfo: BootcampDeadlineInfo;
  progress: BootcampProgress | null;
}

export const DEFAULT_BOOTCAMP_DEADLINE: BootcampDeadlineInfo = {
  deadlineHours: 0.5,
  accountCreatedAt: null,
  deadlineAt: null,
  hoursRemaining: null,
  isOverdue: false,
};

// The missing checklist row is created only once a page behind the earlier gates asks for it,
// never by the early read at sign-in: a stopped account must not get a row it never had.
let createMissingBootcampRow = false;
let creatingBootcampRow: Promise<void> | null = null;
/** Reads the checklist again, this time creating the row when there is none. One run at a time. */
export function createBootcampRow(userId: string): Promise<void> {
  createMissingBootcampRow = true;
  creatingBootcampRow ??= bootcampResource.refresh(userId).finally(() => { creatingBootcampRow = null; });
  return creatingBootcampRow;
}

export const bootcampResource = createUserResource<BootcampCheck>(async (userId) => {
  // One round trip: the role double check, the three settings, the profile and the progress leave together.
  const [rolesRes, settingsRes, profileRes, progressRes] = await Promise.all([
    supabase.from('user_roles').select('role').eq('user_id', userId),
    supabase
      .from('app_settings')
      .select('key, value')
      .in('key', ['bootcamp_required', 'bootcamp_deadline_hours', 'bootcamp_skip_allowed']),
    supabase.from('profiles').select('created_at').eq('user_id', userId).maybeSingle(),
    supabase.from('bootcamp_progress').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  // A manager, Pillar or Owner never sits behind the checklist, even if the role
  // has not reached the app yet on a fresh signup. Nothing is created for them.
  const bypassRoles = ['manager', 'admin', 'owner'];
  if (rolesRes.data?.some((r: { role: string }) => bypassRoles.includes(r.role))) {
    return { bypassByRole: true, globalRequired: true, skipAllowed: false, deadlineInfo: DEFAULT_BOOTCAMP_DEADLINE, progress: null };
  }

  const settingFor = (key: string) =>
    (settingsRes.data as { key: string; value: string | null }[] | null)?.find((r) => r.key === key)?.value ?? null;

  const requiredValue = settingFor('bootcamp_required');
  const deadlineRaw = settingFor('bootcamp_deadline_hours');
  const deadlineHours = deadlineRaw ? parseFloat(deadlineRaw) : 0.5;
  const accountCreatedAt = profileRes.data?.created_at || null;
  let deadlineAt: Date | null = null;
  let hoursRemaining: number | null = null;
  let isOverdue = false;
  if (accountCreatedAt) {
    deadlineAt = new Date(new Date(accountCreatedAt).getTime() + deadlineHours * 60 * 60 * 1000);
    const msRemaining = deadlineAt.getTime() - Date.now();
    hoursRemaining = Math.max(0, msRemaining / (1000 * 60 * 60));
    isOverdue = msRemaining <= 0;
  }

  if (progressRes.error) throw progressRes.error;
  let progress = progressRes.data as unknown as BootcampProgress | null;
  if (!progress && createMissingBootcampRow) {
    const { data: created, error: insertError } = await supabase
      .from('bootcamp_progress')
      .insert({ user_id: userId })
      .select()
      .single();
    if (insertError) throw insertError;
    progress = created as unknown as BootcampProgress;
  }

  return {
    bypassByRole: false,
    globalRequired: requiredValue === null ? true : requiredValue === 'true',
    skipAllowed: settingFor('bootcamp_skip_allowed') === 'true',
    deadlineInfo: { deadlineHours, accountCreatedAt, deadlineAt, hoursRemaining, isOverdue },
    progress,
  };
}, RECHECK_MS);

// ---------- Paperwork ----------

export interface AgreementVersion {
  id: string;
  version: string;
  title: string;
  body_md: string;
}

export interface AgreementState {
  version: AgreementVersion | null;
  accepted: boolean;
}

// In-memory only. A new sign-in gets a different key; token refreshes reuse it.
const agreementCache = new Map<string, Promise<AgreementState>>();

export function agreementKey(userId: string, lastSignInAt: string | null | undefined) {
  return `${userId}:${lastSignInAt ?? ''}`;
}

/** The active paperwork and this person's own acceptances are read together, not one after the other. */
async function loadAgreement(userId: string): Promise<AgreementState> {
  const [versionRes, acceptancesRes] = await Promise.all([
    (supabase as any)
      .from('rep_agreement_versions')
      .select('id, version, title, body_md')
      .eq('active', true)
      .maybeSingle(),
    (supabase as any)
      .from('rep_agreement_acceptances')
      .select('version_id')
      .eq('user_id', userId),
  ]);
  if (versionRes.error) throw versionRes.error;
  const version = versionRes.data as AgreementVersion | null;
  if (!version) return { version: null, accepted: false };
  if (acceptancesRes.error) throw acceptancesRes.error;
  const accepted = ((acceptancesRes.data ?? []) as { version_id: string }[]).some((row) => row.version_id === version.id);
  return { version, accepted };
}

/** The paperwork result for this sign-in: the read already running or finished, or a new one. */
export function agreementFor(key: string, userId: string): Promise<AgreementState> {
  let pending = agreementCache.get(key);
  if (!pending) {
    pending = loadAgreement(userId);
    agreementCache.set(key, pending);
    // A failed read is never kept.
    pending.catch(() => { if (agreementCache.get(key) === pending) agreementCache.delete(key); });
  }
  return pending;
}

/** Reads the paperwork again, for example straight after signing. */
export function reloadAgreement(key: string, userId: string): Promise<AgreementState> {
  agreementCache.delete(key);
  return agreementFor(key, userId);
}

export function clearAgreementCache() {
  agreementCache.clear();
}

// ---------- Starting them together ----------

/**
 * Called the moment a session is known. Every check starts now, next to the profile and
 * role reads, instead of each one waiting for the screen before it to finish.
 */
export function prefetchEntryChecks(user: { id: string; last_sign_in_at?: string | null }) {
  accessStateResource.ensure(user.id);
  recruitGateResource.ensure(user.id);
  bootcampResource.ensure(user.id);
  void agreementFor(agreementKey(user.id, user.last_sign_in_at), user.id).catch(() => undefined);
  // The gate screens' own code, so it is not fetched only after the checks return.
  void import('@/components/BootcampGate').catch(() => undefined);
  void import('@/components/onboarding/FirstAccessEntryGate').catch(() => undefined);
  void import('@/components/workspace/AwaitingIndustryGate').catch(() => undefined);
}

/** Sign-out: nothing from this person is kept for the next sign-in. */
export function resetEntryChecks() {
  accessStateResource.reset();
  recruitGateResource.reset();
  bootcampResource.reset();
  clearAgreementCache();
}
