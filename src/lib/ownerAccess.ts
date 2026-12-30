import { getDisplayName } from '@/lib/hierarchyUtils';
import { roleDisplay } from '@/lib/unifiedRole';

export interface OwnerAccessProfile {
  user_id: string;
  full_name: string | null;
  email: string | null;
  team_id: string | null;
  manager_id: string | null;
  status: string | null;
  archived: boolean | null;
}

export interface OwnerAccessAcceptance {
  id: string;
  user_id: string;
  version_id: string;
  typed_name: string | null;
  user_agent: string | null;
  accepted_at: string;
  signature_data_url: string | null;
  pdf_storage_path: string | null;
  signer_ip: string | null;
  signed_email_status: string | null;
  signed_email_sent_at: string | null;
}

export interface OwnerAccessVersion {
  id: string;
  version: string;
  title: string;
  body_md: string;
  active: boolean;
}

export interface OwnerAccessInput {
  profiles: OwnerAccessProfile[];
  roles: { user_id: string; role: string }[];
  teams: { id: string; name: string }[];
  versions: OwnerAccessVersion[];
  acceptances: OwnerAccessAcceptance[];
}

interface PersonFields {
  userId: string;
  name: string;
  email: string | null;
  role: string;
  team: string | null;
  manager: string | null;
}

export interface SignedContractRow extends PersonFields {
  archived: boolean;
  acceptance: OwnerAccessAcceptance;
  version: OwnerAccessVersion | null;
  /** True when the signature is on the paperwork that is active now. */
  currentVersion: boolean;
  drawn: boolean;
}

export interface UnsignedRow extends PersonFields {
  status: string;
}

const ROLE_ORDER = ['owner', 'admin', 'president', 'manager'];
const rank = (role?: string) => {
  const index = ROLE_ORDER.indexOf(role ?? '');
  return index === -1 ? ROLE_ORDER.length : index;
};

const STATUS_LABEL: Record<string, string> = {
  nlc: 'No longer with company',
  summer_ready: 'Summer ready',
};

function statusLabel(status: string | null): string {
  if (!status) return 'No status';
  return STATUS_LABEL[status] ?? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
}

/**
 * Owner Access lists. Signed: one row per person who has signed any version, showing the
 * signature on the active paperwork when there is one, otherwise their newest. Not signed:
 * every account that is not archived, is not the owner and has no signature at all.
 */
export function buildOwnerAccess(input: OwnerAccessInput): { signed: SignedContractRow[]; unsigned: UnsignedRow[] } {
  const roleByUser = new Map<string, string>();
  for (const row of input.roles) {
    const current = roleByUser.get(row.user_id);
    if (!current || rank(row.role) < rank(current)) roleByUser.set(row.user_id, row.role);
  }
  const teamName = new Map(input.teams.map((team) => [team.id, team.name]));
  const versionById = new Map(input.versions.map((version) => [version.id, version]));
  const profileById = new Map(input.profiles.map((profile) => [profile.user_id, profile]));
  const nameOf = (profile: OwnerAccessProfile | undefined) => (profile ? getDisplayName(profile.full_name) || '' : '');

  const person = (userId: string, fallbackName: string): PersonFields => {
    const profile = profileById.get(userId);
    return {
      userId,
      name: nameOf(profile) || fallbackName || 'Unnamed',
      email: profile?.email || null,
      role: roleDisplay(roleByUser.get(userId)),
      team: (profile?.team_id && teamName.get(profile.team_id)) || null,
      manager: (profile?.manager_id && nameOf(profileById.get(profile.manager_id))) || null,
    };
  };

  const best = new Map<string, OwnerAccessAcceptance>();
  for (const acceptance of input.acceptances) {
    const existing = best.get(acceptance.user_id);
    if (!existing) { best.set(acceptance.user_id, acceptance); continue; }
    const active = Boolean(versionById.get(acceptance.version_id)?.active);
    const existingActive = Boolean(versionById.get(existing.version_id)?.active);
    if (active !== existingActive ? active : acceptance.accepted_at > existing.accepted_at) best.set(acceptance.user_id, acceptance);
  }

  const signed: SignedContractRow[] = [...best.values()]
    .map((acceptance) => {
      const version = versionById.get(acceptance.version_id) ?? null;
      return {
        ...person(acceptance.user_id, acceptance.typed_name?.trim() || ''),
        archived: profileById.get(acceptance.user_id)?.archived === true,
        acceptance,
        version,
        currentVersion: Boolean(version?.active),
        drawn: Boolean(acceptance.signature_data_url),
      };
    })
    .sort((a, b) => (a.acceptance.accepted_at < b.acceptance.accepted_at ? 1 : -1));

  const unsigned: UnsignedRow[] = input.profiles
    .filter((profile) => profile.archived !== true && !best.has(profile.user_id) && roleByUser.get(profile.user_id) !== 'owner' && (profile.email || '').toLowerCase() !== 'mjscoots9@gmail.com')
    .map((profile) => ({ ...person(profile.user_id, ''), status: statusLabel(profile.status) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return { signed, unsigned };
}

/** Plain text search over the fields shown on a row. */
export function matchesPerson(row: PersonFields, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [row.name, row.email, row.role, row.team, row.manager].some((value) => value?.toLowerCase().includes(needle));
}

/** Signing times are shown in Arizona time, which has no daylight saving. */
export function arizonaDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.toLocaleString('en-US', { timeZone: 'America/Phoenix', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} MST`;
}
