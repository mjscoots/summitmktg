import { useEffect, useMemo, useState } from 'react';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ShareMyLinkBar } from '@/components/recruiting/MyRefCodeCard';
import { useAuth } from '@/hooks/useAuth';
import { useTrainingProgress } from '@/hooks/useTrainingProgress';
import { supabase } from '@/integrations/supabase/client';
import { tierOf } from '@/lib/tiers';
import type { DownlineMember } from '@/hooks/useDownline';

type ProfileMetrics = { user_id: string; cumulative_points: number | null; created_at: string | null; rep_year: string | null };
type Lesson = { id: string; module_id: string; title: string; display_order: number; is_active: boolean | null };
type Module = { id: string; course_id: string; title: string; display_order: number; is_active: boolean | null };
type Course = { id: string; title: string; is_active: boolean | null };
type Finished = { user_id: string; lesson_id: string; completed_at: string | null };
type TrainingDetail = { nextModule?: string; lastTitle?: string; lastAt?: string };
const normalize = (name?: string | null) => (name || '').trim().toLowerCase();

function orderTree(rows: DownlineMember[]) {
  const sorted = [...rows].sort((a, b) => (a.depth ?? 0) - (b.depth ?? 0) || a.full_name.localeCompare(b.full_name));
  const children = new Map<string, DownlineMember[]>();
  const roots: DownlineMember[] = [];
  sorted.forEach((row) => {
    const matches = sorted.filter((parent) => parent.user_id !== row.user_id && normalize(parent.full_name) === normalize(row.direct_manager) && (parent.depth ?? 0) < (row.depth ?? 0));
    const parent = matches.length === 1 ? matches[0] : undefined;
    if (parent) children.set(parent.user_id, [...(children.get(parent.user_id) || []), row]);
    else roots.push(row);
  });
  const ordered: DownlineMember[] = [];
  const seen = new Set<string>();
  const visit = (row: DownlineMember) => {
    if (seen.has(row.user_id)) return;
    seen.add(row.user_id);
    ordered.push(row);
    (children.get(row.user_id) || []).forEach(visit);
  };
  roots.forEach(visit);
  sorted.forEach(visit);
  return ordered;
}

function relative(value?: string | null) {
  if (!value || !Number.isFinite(new Date(value).getTime())) return '–';
  return formatDistanceToNow(new Date(value), { addSuffix: true });
}

export default function MyTreePage() {
  const { user, profile, role } = useAuth();
  const staff = tierOf(role) === 'admin' || tierOf(role) === 'owner';
  const [rootId, setRootId] = useState('');
  const [options, setOptions] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<DownlineMember[]>([]);
  const [metrics, setMetrics] = useState<Map<string, ProfileMetrics>>(new Map());
  const [details, setDetails] = useState<Map<string, TrainingDetail>>(new Map());
  const [readableProgress, setReadableProgress] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const userIds = useMemo(() => rows.map((row) => row.user_id), [rows]);
  const training = useTrainingProgress(userIds);

  useEffect(() => { setRootId(user?.id || ''); }, [user?.id]);

  useEffect(() => {
    if (!user || !rootId) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      setRows([]);
      setMetrics(new Map());
      setDetails(new Map());
      setReadableProgress(new Set());
      try {
        const result = await supabase.rpc('get_downline_from_edges', { _manager_user_id: rootId });
        if (result.error) throw result.error;
        if (cancelled) return;
        const members = await keepVisibleMembers((result.data || []) as DownlineMember[]);
        if (cancelled) return;
        setRows(members);
        if (staff && rootId === user.id) {
          const direct = await supabase.from('profiles').select('user_id, full_name, direct_manager')
            .eq('manager_id', user.id).eq('archived', false);
          if (cancelled) return;
          const candidates = [...members, ...(direct.data || [])];
          const parentNames = new Set(candidates.map((p) => normalize(p.direct_manager)).filter(Boolean));
          const managers = candidates.filter((p) => parentNames.has(normalize(p.full_name)));
          const unique = new Map(managers.map((p) => [p.user_id, { id: p.user_id, name: p.full_name || 'Unnamed rep' }]));
          unique.set(user.id, { id: user.id, name: profile?.full_name || 'My tree' });
          setOptions([...unique.values()].sort((a, b) => a.name.localeCompare(b.name)));
        }
        const ids = members.map((p) => p.user_id);
        if (!ids.length) return;
        const [profiles, finished, lessons, modules, courses] = await Promise.all([
          supabase.from('profiles').select('user_id, cumulative_points, created_at, rep_year').in('user_id', ids),
          supabase.from('lesson_progress').select('user_id, lesson_id, completed_at').in('user_id', ids)
            .not('completed_at', 'is', null).order('completed_at', { ascending: false }),
          supabase.from('training_lessons').select('id, module_id, title, display_order, is_active'),
          supabase.from('training_modules').select('id, course_id, title, display_order, is_active'),
          supabase.from('training_courses').select('id, title, is_active'),
        ]);
        if (cancelled) return;
        if (!profiles.error) setMetrics(new Map(((profiles.data || []) as ProfileMetrics[]).map((p) => [p.user_id, p])));
        if (finished.error || lessons.error || modules.error || courses.error) return;
        const lessonRows = (lessons.data || []) as Lesson[];
        const moduleMap = new Map(((modules.data || []) as Module[]).map((m) => [m.id, m]));
        const courseMap = new Map(((courses.data || []) as Course[]).map((c) => [c.id, c]));
        const lessonMap = new Map(lessonRows.map((l) => [l.id, l]));
        const completions = (finished.data || []) as Finished[];
        const nextDetails = new Map<string, TrainingDetail>();
        ids.forEach((id) => {
          const own = completions.filter((p) => p.user_id === id);
          const latest = own[0];
          if (!latest?.completed_at) return;
          const last = lessonMap.get(latest.lesson_id);
          const mod = last ? moduleMap.get(last.module_id) : undefined;
          const course = mod ? courseMap.get(mod.course_id) : undefined;
          if (!last || !mod || !course) return;
          const ordered = lessonRows.filter((l) => l.is_active !== false && moduleMap.get(l.module_id)?.is_active !== false && moduleMap.get(l.module_id)?.course_id === course.id && course.is_active !== false)
            .sort((a, b) => (moduleMap.get(a.module_id)?.display_order ?? 0) - (moduleMap.get(b.module_id)?.display_order ?? 0) || a.display_order - b.display_order);
          const done = new Set(own.map((p) => p.lesson_id));
          const position = ordered.findIndex((l) => l.id === last.id);
          const next = position >= 0 ? ordered.slice(position + 1).find((l) => !done.has(l.id)) : undefined;
          nextDetails.set(id, { lastTitle: last.title, lastAt: latest.completed_at, nextModule: next ? moduleMap.get(next.module_id)?.title : undefined });
        });
        setDetails(nextDetails);
        // An empty RLS-filtered result cannot prove that someone's completion count is zero.
        setReadableProgress(new Set(completions.map((p) => p.user_id)));
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load your tree.');
      } finally { if (!cancelled) setLoading(false); }
    };
    void load();
    return () => { cancelled = true; };
  }, [rootId, user?.id, staff]);

  const visible = useMemo(() => orderTree(rows).filter((p) => normalize(p.full_name).includes(normalize(search))), [rows, search]);
  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        <PageHeader title="My tree" context="Everyone under you, every level. Tap a name for their profile." />
        <section className="space-y-2" aria-label="Your sign-up link">
          <h2 className="text-sm font-semibold text-foreground">Your sign-up link</h2>
          <ShareMyLinkBar />
        </section>
        <div className="flex flex-wrap gap-3">
          {staff && <div className="w-full sm:max-w-xs">
            <label className="mb-1 block text-sm text-muted-foreground">Whose tree</label>
            <Select value={rootId} onValueChange={setRootId}>
              <SelectTrigger className="min-h-11"><SelectValue placeholder="My tree" /></SelectTrigger>
              <SelectContent>{(options.length ? options : user ? [{ id: user.id, name: profile?.full_name || 'My tree' }] : []).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>}
          <Input aria-label="Search names" placeholder="Search names" value={search} onChange={(e) => setSearch(e.target.value)} className="min-h-11 min-w-0 flex-1 self-end" />
        </div>
        {loading ? <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 w-full rounded-lg" />)}</div>
          : error ? <p role="alert" className="text-sm text-destructive">{error}</p>
          : rows.length === 0 ? <p className="py-8 text-sm text-muted-foreground">No one is linked under you yet. Share your sign-up link to start your tree.</p>
          : visible.length === 0 ? <p className="py-8 text-sm text-muted-foreground">No names match your search.</p>
          : <div className="space-y-3">{visible.map((person) => {
            const metric = metrics.get(person.user_id);
            const progress = readableProgress.has(person.user_id) && metric ? training.progress.get(person.user_id) : undefined;
            const detail = details.get(person.user_id);
            const rookie = !person.role || person.role === 'rookie';
            const indent = Math.min(4, Math.max(0, (person.depth ?? 1) - 1));
            return <div key={person.user_id} className={['', 'pl-2 sm:pl-4', 'pl-4 sm:pl-8', 'pl-6 sm:pl-12', 'pl-8 sm:pl-16'][indent]}>
              <Link to={`/app/person/${person.user_id}`} className="block min-h-11 space-y-2 rounded-lg border border-border bg-card p-4 text-foreground hover:border-primary">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1"><h2 className="break-words font-semibold">{person.full_name}</h2><p className="text-xs text-muted-foreground">{rookie ? `Rookie of ${person.direct_manager || '–'}` : person.role ? person.role.charAt(0).toUpperCase() + person.role.slice(1) : '–'}</p></div>
                  <span className="shrink-0 rounded border border-border px-2 py-1 text-xs">Level {person.depth ?? '–'}</span>
                </div>
                <p className="text-xs text-muted-foreground">Last active: {relative(person.last_active_at)}</p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span>Training: {training.isLoading ? '–' : progress && progress.total > 0 ? `${progress.percentage}%` : '–'}</span>
                  <span>Lessons finished: {training.isLoading ? '–' : progress?.completed ?? '–'}</span>
                  <span>Lifetime points: {metric?.cumulative_points ?? '–'}</span>
                </div>
                {rookie && (detail ? <div className="space-y-1 text-xs text-muted-foreground">
                  <p>Training on: {detail.nextModule || '–'}</p>
                  <p>Last finished: {detail.lastTitle}, {detail.lastAt ? new Date(detail.lastAt).toLocaleDateString() : '–'}</p>
                </div> : <p className="text-xs text-muted-foreground">Training detail shows once you have manager access.</p>)}
              </Link>
            </div>;
          })}</div>}
      </div>
    </AppLayout>
  );
}