import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { LoadingList } from '@/components/shared/LoadingList';
import { getDisplayName } from '@/lib/hierarchyUtils';
import { formatLastActive } from '@/lib/lastActive';
import { roleDisplay } from '@/lib/unifiedRole';

interface ContractRow {
  user_id: string;
  name: string;
  role: string;
  team: string;
  hasPhoto: boolean;
  lastActiveAt: string | null;
  signed: { version: string; typedName: string; acceptedAt: string } | null;
}

const ROLE_ORDER = ['owner', 'admin', 'president', 'manager'];
const rank = (role?: string) => {
  const i = ROLE_ORDER.indexOf(role ?? '');
  return i === -1 ? ROLE_ORDER.length : i;
};

/** Owner only: who has signed the site agreement. Mounted only for the real owner. */
export function ContractsPanel() {
  const [rows, setRows] = useState<ContractRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [people, roles, teams, versions, acceptances] = await Promise.all([
        supabase.from('profiles').select('user_id, full_name, avatar_url, team_id, last_active_at, status').eq('archived', false).order('full_name'),
        supabase.from('user_roles').select('user_id, role'),
        supabase.from('teams').select('id, name'),
        (supabase as any).from('rep_agreement_versions').select('id, version, active'),
        (supabase as any).from('rep_agreement_acceptances').select('user_id, version_id, typed_name, accepted_at').order('accepted_at', { ascending: false }),
      ]);
      if (!alive) return;
      if (people.error || versions.error || acceptances.error) {
        setFailed(true);
        return;
      }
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
      const signedByUser = new Map<string, ContractRow['signed'] & { active: boolean }>();
      for (const a of (acceptances.data ?? []) as any[]) {
        const v = versionById.get(a.version_id);
        const existing = signedByUser.get(a.user_id);
        if (existing && (existing.active || !v?.active)) continue;
        signedByUser.set(a.user_id, { version: v?.version ?? '', typedName: a.typed_name, acceptedAt: a.accepted_at, active: Boolean(v?.active) });
      }
      setRows(
        (people.data ?? [])
          .filter(p => p.status !== 'nlc' && p.status !== 'rejected')
          .map(p => ({
            user_id: p.user_id,
            name: getDisplayName(p.full_name) || 'Unnamed',
            role: roleDisplay(roleByUser.get(p.user_id)),
            team: (p.team_id && teamName.get(p.team_id)) || 'Unassigned',
            hasPhoto: Boolean(p.avatar_url?.trim()),
            lastActiveAt: p.last_active_at,
            signed: signedByUser.get(p.user_id) ?? null,
          })),
      );
    })().catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  if (failed) return <p className="rounded-2xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">Could not load contracts. Please try again.</p>;
  if (!rows) return <LoadingList rows={6} />;

  const signedCount = rows.filter(r => r.signed).length;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {signedCount} of {rows.length} active accounts have signed. Only you can see this.
      </p>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Team</th>
              <th className="px-4 py-2.5">Profile photo</th>
              <th className="px-4 py-2.5">Last active</th>
              <th className="px-4 py-2.5">Site agreement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(row => (
              <tr key={row.user_id}>
                <td className="px-4 py-3 font-medium text-foreground">{row.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.role}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.team}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.hasPhoto ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3 text-muted-foreground">{formatLastActive(row.lastActiveAt)}</td>
                <td className="px-4 py-3">
                  {row.signed ? (
                    <>
                      <p className="font-medium text-foreground">Signed{row.signed.version ? ` v${row.signed.version.replace(/^v/i, '')}` : ''}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.signed.typedName} · {new Date(row.signed.acceptedAt).toLocaleDateString()}
                      </p>
                    </>
                  ) : (
                    <span className="text-muted-foreground">Not signed</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No active accounts.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ContractsPanel;
