import { useEffect, useMemo, useState } from 'react';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { LoadingList } from '@/components/shared/LoadingList';
import { supabase } from '@/integrations/supabase/client';

interface RepRow {
  user_id: string;
  full_name: string | null;
  experience: string | null;
  team_id: string | null;
  manager_id: string | null;
  direct_manager: string | null;
}

const PAGE = 1000;
const LEADER_ROLES = ['manager', 'president', 'admin', 'owner'];

/** Rookie, Veteran or Manager: a leader role wins over the experience on the profile. */
export function repKind(role: string | undefined, experience: string | null): 'Manager' | 'Veteran' | 'Rookie' {
  if (role && LEADER_ROLES.includes(role)) return 'Manager';
  return experience === 'veteran' ? 'Veteran' : 'Rookie';
}

/**
 * Every active rep the signed-in person is allowed to see, in one flat list, across all
 * industries. The existing privacy rules decide the rows, so nothing here widens access.
 */
export function AllRepsList() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<RepRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [roles, setRoles] = useState<Map<string, string>>(new Map());
  const [teams, setTeams] = useState<Map<string, string>>(new Map());
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      const all: RepRow[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('profiles')
          .select('user_id, full_name, experience, team_id, manager_id, direct_manager')
          .eq('archived', false)
          .neq('status', 'nlc')
          .order('full_name')
          .order('user_id')
          .range(from, from + PAGE - 1);
        if (error) {
          if (active) setFailed(true);
          return;
        }
        all.push(...((data as RepRow[]) ?? []));
        if (!data || data.length < PAGE) break;
      }
      const shown = await keepVisibleMembers(all);
      const [roleRows, teamRows] = await Promise.all([
        supabase.from('user_roles').select('user_id, role'),
        supabase.from('teams').select('id, name'),
      ]);
      if (!active) return;
      const roleMap = new Map<string, string>();
      for (const row of roleRows.data ?? []) {
        // Keep the leader role when someone has more than one.
        if (!roleMap.has(row.user_id) || LEADER_ROLES.includes(row.role)) roleMap.set(row.user_id, row.role);
      }
      setRoles(roleMap);
      setTeams(new Map((teamRows.data ?? []).map((team) => [team.id, team.name])));
      setRows(shown);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const list = useMemo(() => {
    if (!rows) return [];
    const names = new Map(rows.map((row) => [row.user_id, row.full_name || '']));
    const shaped = rows.map((row) => ({
      user_id: row.user_id,
      name: row.full_name || 'No name',
      kind: repKind(roles.get(row.user_id), row.experience),
      team: (row.team_id && teams.get(row.team_id)) || 'No team',
      manager: (row.manager_id && names.get(row.manager_id)) || row.direct_manager || 'No manager',
    }));
    const q = search.trim().toLowerCase();
    return q ? shaped.filter((rep) => [rep.name, rep.kind, rep.team, rep.manager].some((value) => value.toLowerCase().includes(q))) : shaped;
  }, [rows, roles, teams, search]);

  if (failed) return <p className="py-10 text-center text-sm text-destructive">The rep list did not load. Try again in a moment.</p>;
  if (!rows) return <LoadingList rows={6} />;

  return (
    <div>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search a name, team or manager"
          className="h-11 pl-9"
          aria-label="Search every rep"
        />
      </div>
      <p className="mb-3 text-[13px] text-muted-foreground">{list.length} of {rows.length} active {rows.length === 1 ? 'rep' : 'reps'}</p>
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-card/60">
        {list.map((rep, index) => (
          <button
            key={rep.user_id}
            type="button"
            onClick={() => navigate(`/app/person/${rep.user_id}`)}
            data-all-reps-row
            className={`flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[0.03] ${index > 0 ? 'border-t border-white/[0.06]' : ''}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">{rep.name}</span>
              <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">{rep.team} · Manager: {rep.manager}</span>
            </span>
            <span className="shrink-0 rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-foreground">{rep.kind}</span>
          </button>
        ))}
        {list.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted-foreground">No one found</p>}
      </div>
    </div>
  );
}
