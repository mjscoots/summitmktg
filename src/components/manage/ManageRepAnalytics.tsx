import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { hasProfilePhoto } from '@/lib/inviteFunnel';
import { formatLastActive } from '@/lib/lastActive';
import { getDisplayName } from '@/lib/hierarchyUtils';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { OBSIDIAN } from '@/lib/obsidian';
import { cn } from '@/lib/utils';

interface RepRow {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  manager_id: string | null;
  last_active_at: string | null;
  contract_signed_at: string | null;
  experience: string | null;
}

interface CheckRow { user_id: string; chapter: number; score: number | null; passed: boolean | null; created_at: string }

interface RepStats {
  rep: RepRow;
  role: string;
  managerName: string | null;
  sectionsPassed: number;
  sectionsTotal: number;
  attempts: number;
  lastScore: number | null;
  lastChapter: number | null;
  sunblock: boolean;
  signed: boolean;
  onboarded: boolean;
  activeDays30: number;
}

const CHAPTERS = 6;

async function loadManageAnalytics(viewerId: string, owner: boolean): Promise<RepStats[]> {
  const profilesRes = await supabase
    .from('profiles')
    .select('user_id, full_name, avatar_url, manager_id, last_active_at, contract_signed_at, experience, status')
    .eq('archived', false)
    .order('full_name');
  if (profilesRes.error) throw profilesRes.error;
  const rolesRes = await supabase.from('user_roles').select('user_id, role');
  const roleByUser = new Map<string, string>();
  for (const r of rolesRes.data ?? []) {
    if (!roleByUser.has(r.user_id) || r.role === 'owner' || r.role === 'manager') roleByUser.set(r.user_id, r.role);
  }
  let people = ((profilesRes.data ?? []) as (RepRow & { status: string | null })[])
    .filter((p) => p.status !== 'nlc' && p.status !== 'rejected')
    .filter((p) => roleByUser.get(p.user_id) !== 'owner');
  people = await keepVisibleMembers(people);

  if (!owner) {
    const children = new Map<string, string[]>();
    for (const p of people) {
      if (!p.manager_id) continue;
      children.set(p.manager_id, [...(children.get(p.manager_id) ?? []), p.user_id]);
    }
    const down = new Set<string>();
    const stack = [...(children.get(viewerId) ?? [])];
    while (stack.length) {
      const id = stack.pop()!;
      if (down.has(id)) continue;
      down.add(id);
      stack.push(...(children.get(id) ?? []));
    }
    people = people.filter((p) => down.has(p.user_id));
  }

  const ids = people.map((p) => p.user_id);
  if (ids.length === 0) return [];
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [checks, boot, days] = await Promise.all([
    (supabase as any).from('pitch_chapter_checks').select('user_id, chapter, score, passed, created_at').in('user_id', ids).order('created_at', { ascending: true }),
    supabase.from('bootcamp_progress').select('user_id, sunblock_video_url').in('user_id', ids),
    supabase.from('activity_days').select('user_id, day').in('user_id', ids).gte('day', since),
  ]);
  const nameById = new Map(((profilesRes.data ?? []) as RepRow[]).map((p) => [p.user_id, getDisplayName(p.full_name)]));
  const byUser = new Map<string, CheckRow[]>();
  for (const c of ((checks.data ?? []) as CheckRow[])) byUser.set(c.user_id, [...(byUser.get(c.user_id) ?? []), c]);
  const sunblock = new Set(((boot.data ?? []) as { user_id: string; sunblock_video_url: string | null }[]).filter((b) => Boolean(b.sunblock_video_url)).map((b) => b.user_id));
  const activeDays = new Map<string, Set<string>>();
  for (const d of ((days.data ?? []) as { user_id: string; day: string }[])) {
    if (!activeDays.has(d.user_id)) activeDays.set(d.user_id, new Set());
    activeDays.get(d.user_id)!.add(d.day);
  }

  return people.map((rep) => {
    const list = byUser.get(rep.user_id) ?? [];
    const latest = new Map<number, CheckRow>();
    for (const c of list) latest.set(c.chapter, c);
    const last = list[list.length - 1];
    return {
      rep,
      role: roleByUser.get(rep.user_id) ?? 'rookie',
      managerName: rep.manager_id ? nameById.get(rep.manager_id) ?? null : null,
      sectionsPassed: [...latest.values()].filter((c) => c.passed).length,
      sectionsTotal: CHAPTERS,
      attempts: list.length,
      lastScore: last?.score ?? null,
      lastChapter: last?.chapter ?? null,
      sunblock: sunblock.has(rep.user_id),
      signed: Boolean(rep.contract_signed_at),
      onboarded: hasProfilePhoto(rep.avatar_url),
      activeDays30: activeDays.get(rep.user_id)?.size ?? 0,
    };
  });
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[13px] font-semibold tabular-nums text-foreground">{value}</p>
      <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

type SortKey = 'name' | 'progress' | 'active';

/** Dec 30 2026 (Mathew): Manage shows the manager's reps with training progress, last online and an analytics breakdown. The owner sees everyone. */
export function ManageRepAnalytics() {
  const { user, realRole } = useAuth();
  const owner = realRole === 'owner';
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('name');
  const [openId, setOpenId] = useState<string | null>(null);
  const data = useQuery({
    queryKey: ['manage-rep-analytics', user?.id, owner],
    queryFn: () => loadManageAnalytics(user!.id, owner),
    enabled: Boolean(user?.id),
  });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (data.data ?? []).filter((r) => !q || (r.rep.full_name ?? '').toLowerCase().includes(q));
    return [...list].sort((a, b) => {
      if (sort === 'progress') return b.sectionsPassed - a.sectionsPassed;
      if (sort === 'active') return (b.rep.last_active_at ?? '').localeCompare(a.rep.last_active_at ?? '');
      return (a.rep.full_name ?? '').localeCompare(b.rep.full_name ?? '');
    });
  }, [data.data, query, sort]);

  return (
    <section aria-label="Rep analytics" className="mt-6 space-y-3" data-manage-analytics>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">{owner ? 'Everyone' : 'Your reps'}</h2>
          <p className="text-sm text-muted-foreground">Training progress, last online and activity.</p>
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort reps"
          className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm text-foreground"
        >
          <option value="name">Sort: Name</option>
          <option value="progress">Sort: Progress</option>
          <option value="active">Sort: Last online</option>
        </select>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name"
          aria-label="Search reps"
          className="min-h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground"
        />
      </div>

      {data.isError ? (
        <p className={cn('px-4 py-8 text-center text-sm text-muted-foreground', OBSIDIAN.card)}>Could not load rep analytics. Try again in a moment.</p>
      ) : data.isLoading ? (
        <div className={cn('h-32 animate-pulse', OBSIDIAN.card)} aria-busy="true" />
      ) : rows.length === 0 ? (
        <p className={cn('px-4 py-8 text-center text-sm text-muted-foreground', OBSIDIAN.card)}>No reps to show yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => {
            const open = openId === r.rep.user_id;
            return (
              <li key={r.rep.user_id} className={cn('overflow-hidden', OBSIDIAN.card)} data-manage-rep={r.rep.user_id}>
                <button type="button" onClick={() => setOpenId(open ? null : r.rep.user_id)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[15px] font-semibold text-foreground">{getDisplayName(r.rep.full_name) || 'Unnamed'}</span>
                      {!r.onboarded && <span className="shrink-0 rounded-full border border-white/[0.1] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Not onboarded</span>}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {r.role === 'manager' ? 'Manager' : 'Rookie'}{r.managerName ? ' · Manager: ' + r.managerName : ''} · Last online {formatLastActive(r.rep.last_active_at)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums text-foreground">{r.sectionsPassed}/{r.sectionsTotal}</span>
                    <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">sections</span>
                  </span>
                  <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
                </button>
                {open && (
                  <div className="grid grid-cols-2 gap-3 border-t border-white/[0.06] px-4 py-3 sm:grid-cols-4" data-manage-rep-detail>
                    <Stat label="Pitch sections passed" value={r.sectionsPassed + ' of ' + r.sectionsTotal} />
                    <Stat label="Video attempts" value={String(r.attempts)} />
                    <Stat label="Last score" value={r.lastScore === null ? 'No attempts' : String(r.lastScore) + (r.lastChapter ? ' (section ' + r.lastChapter + ')' : '')} />
                    <Stat label="Sunblock interview" value={r.sunblock ? 'Recorded' : 'Not recorded'} />
                    <Stat label="Contract" value={r.signed ? 'Signed' : 'Not signed'} />
                    <Stat label="Onboarding" value={r.onboarded ? 'Onboarded' : 'Not onboarded'} />
                    <Stat label="Active days (30d)" value={String(r.activeDays30)} />
                    <Stat label="Last online" value={formatLastActive(r.rep.last_active_at)} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
