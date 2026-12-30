import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { getDisplayName } from '@/lib/hierarchyUtils';
import { hasProfilePhoto, inviteFunnel, type InviteFunnel } from '@/lib/inviteFunnel';
import { roleDisplay } from '@/lib/unifiedRole';

/**
 * 'full' is the owner and admins: the database lets only them read other people's paperwork.
 * 'invites' is a manager: their own invite counts, and nobody's paperwork.
 */
export type ContractsScope = 'full' | 'invites';

export interface ContractRow {
  user_id: string;
  name: string;
  role: string;
  team: string;
  hasPhoto: boolean;
  lastActiveAt: string | null;
  nextSeasonSigned: boolean;
  signed: { version: string; typedName: string; acceptedAt: string } | null;
}

export interface ContractsData {
  scope: ContractsScope;
  rows: ContractRow[];
  signedCount: number;
  nextSeasonSigned: number;
  invites: InviteFunnel;
}

const ROLE_ORDER = ['owner', 'admin', 'president', 'manager'];
const rank = (role?: string) => {
  const i = ROLE_ORDER.indexOf(role ?? '');
  return i === -1 ? ROLE_ORDER.length : i;
};

async function loadContracts(scope: ContractsScope): Promise<ContractsData> {
  if (scope === 'invites') {
    const { data, error } = await (supabase as any).rpc('my_invites');
    if (error) throw error;
    return { scope, rows: [], signedCount: 0, nextSeasonSigned: 0, invites: inviteFunnel(data) };
  }

  const [people, roles, teams, versions, acceptances, invites] = await Promise.all([
    supabase.from('profiles').select('user_id, full_name, avatar_url, team_id, last_active_at, status, next_year_status').eq('archived', false).order('full_name'),
    supabase.from('user_roles').select('user_id, role'),
    supabase.from('teams').select('id, name'),
    (supabase as any).from('rep_agreement_versions').select('id, version, active'),
    (supabase as any).from('rep_agreement_acceptances').select('user_id, version_id, typed_name, accepted_at').order('accepted_at', { ascending: false }),
    (supabase as any).rpc('all_invites'),
  ]);
  const failed = people.error || versions.error || acceptances.error || invites.error;
  if (failed) throw failed;

  const roleByUser = new Map<string, string>();
  for (const row of roles.data ?? []) {
    const current = roleByUser.get(row.user_id);
    if (!current || rank(row.role) < rank(current)) roleByUser.set(row.user_id, row.role);
  }
  const teamName = new Map((teams.data ?? []).map(t => [t.id, t.name]));
  const versionById = new Map<string, { version: string; active: boolean }>(
    ((versions.data ?? []) as any[]).map(v => [v.id, { version: v.version, active: v.active }]),
  );
  // Newest first: the active version wins, otherwise the most recent signature.
  const signedByUser = new Map<string, NonNullable<ContractRow['signed']> & { active: boolean }>();
  for (const a of (acceptances.data ?? []) as any[]) {
    const v = versionById.get(a.version_id);
    const existing = signedByUser.get(a.user_id);
    if (existing && (existing.active || !v?.active)) continue;
    signedByUser.set(a.user_id, { version: v?.version ?? '', typedName: a.typed_name, acceptedAt: a.accepted_at, active: Boolean(v?.active) });
  }

  const rows: ContractRow[] = (people.data ?? [])
    .filter(p => p.status !== 'nlc' && p.status !== 'rejected' && roleByUser.get(p.user_id) !== 'owner')
    .map(p => ({
      user_id: p.user_id,
      name: getDisplayName(p.full_name) || 'Unnamed',
      role: roleDisplay(roleByUser.get(p.user_id)),
      team: (p.team_id && teamName.get(p.team_id)) || 'Unassigned',
      hasPhoto: hasProfilePhoto(p.avatar_url),
      lastActiveAt: p.last_active_at,
      nextSeasonSigned: p.next_year_status === 'Signed',
      signed: signedByUser.get(p.user_id) ?? null,
    }));

  return {
    scope,
    rows,
    signedCount: rows.filter(r => r.signed).length,
    nextSeasonSigned: rows.filter(r => r.nextSeasonSigned).length,
    invites: inviteFunnel(invites.data),
  };
}

/** Real paperwork and invite numbers for the Team screen; nothing is read for a scope of null. */
export function useContractsData(scope: ContractsScope | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['team-contracts', scope, user?.id],
    queryFn: () => loadContracts(scope!),
    enabled: Boolean(scope && user?.id),
  });
}
