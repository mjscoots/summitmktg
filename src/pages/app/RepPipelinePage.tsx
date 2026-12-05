import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { REQUIRED_TRAININGS } from '@/config/repPipeline';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface RawDay {
  day?: unknown;
  title?: unknown;
  complete?: unknown;
  done?: unknown;
}

interface RawRepRow {
  user_id?: unknown;
  full_name?: unknown;
  week?: {
    full_name?: unknown;
    days?: unknown;
  } | null;
}

interface PipelineDay {
  day: number;
  title: string;
  done: boolean;
}

interface PipelineRep {
  userId: string;
  name: string;
  days: PipelineDay[];
  completed: number;
  nextOpen: number | null;
  ready: boolean;
}

interface SavedRepName {
  id: string;
  full_name: string;
  created_at: string;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeRep(row: RawRepRow, names: Map<string, string>): PipelineRep | null {
  if (typeof row.user_id !== 'string' || !row.user_id) return null;

  const rawDays = Array.isArray(row.week?.days) ? row.week.days : [];
  const days = rawDays
    .map((value, index) => {
      const raw = (value && typeof value === 'object' ? value : {}) as RawDay;
      const dayNumber = Number(raw.day);
      return {
        day: Number.isFinite(dayNumber) ? dayNumber : index + 1,
        title: text(raw.title) || `Training ${index + 1}`,
        done: raw.complete === true || raw.done === true,
      };
    })
    .sort((a, b) => a.day - b.day)
    .slice(0, REQUIRED_TRAININGS);

  const completed = days.filter((day) => day.done).length;
  const ready = days.length > 0 && completed === days.length;
  const firstOpen = days.findIndex((day) => !day.done);
  const payloadName = text(row.full_name) || text(row.week?.full_name);

  return {
    userId: row.user_id,
    name: payloadName || names.get(row.user_id) || 'Unnamed rep',
    days,
    completed,
    nextOpen: ready ? null : firstOpen >= 0 ? firstOpen + 1 : 1,
    ready,
  };
}

export default function RepPipelinePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [reload, setReload] = useState(0);
  const [savedNames, setSavedNames] = useState<SavedRepName[]>([]);
  const [reps, setReps] = useState<PipelineRep[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(false);
      const [{ data, error: rpcError }, { data: pendingNames, error: pendingError }] = await Promise.all([
        (supabase as any).rpc('get_first_week_rows'),
        (supabase as any).from('pending_reps').select('id, full_name, created_at').eq('archived', false),
      ]);
      if (!active) return;

      if (rpcError || !Array.isArray(data) || pendingError || !Array.isArray(pendingNames)) {
        setReps([]);
        setSavedNames([]);
        setError(true);
        setLoading(false);
        return;
      }

      const rawRows = data as RawRepRow[];
      const ids = rawRows
        .map((row) => row.user_id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0);
      const names = new Map<string, string>();

      if (ids.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', ids);
        if (!active) return;
        (profiles || []).forEach((profile) => {
          if (profile.full_name) names.set(profile.user_id, profile.full_name);
        });
      }

      setReps(rawRows.map((row) => normalizeRep(row, names)).filter((rep): rep is PipelineRep => rep !== null));
      setSavedNames(pendingNames as SavedRepName[]);
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [user, reload]);

  const trimmedName = name.trim();
  const validName = trimmedName.length >= 1 && trimmedName.length <= 120;

  const saveName = async () => {
    if (!user || !validName || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      const { error: insertError } = await (supabase as any)
        .from('pending_reps')
        .insert({ full_name: trimmedName });
      if (insertError) {
        setSaveError(true);
        return;
      }
      setAddOpen(false);
      setName('');
      setReload((value) => value + 1);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const sortedReps = [...reps].sort((a, b) => {
    if (a.ready !== b.ready) return Number(a.ready) - Number(b.ready);
    if (a.completed !== b.completed) return a.completed - b.completed;
    if (a.nextOpen !== b.nextOpen) return (a.nextOpen ?? REQUIRED_TRAININGS) - (b.nextOpen ?? REQUIRED_TRAININGS);
    return a.name.localeCompare(b.name);
  });
  const readyCount = reps.filter((rep) => rep.ready).length;
  const earlyCutoff = Math.ceil(REQUIRED_TRAININGS / 2);
  const earlyCount = reps.filter((rep) => rep.nextOpen !== null && rep.nextOpen <= earlyCutoff).length;
  const lateCount = reps.filter((rep) => rep.nextOpen !== null && rep.nextOpen > earlyCutoff).length;

  const counters = [
    { label: 'In the pipe', value: reps.length + savedNames.length },
    { label: 'Field-ready', value: readyCount },
    { label: `Trainings 1 to ${earlyCutoff}`, value: earlyCount },
    { label: `Trainings ${earlyCutoff + 1} to ${REQUIRED_TRAININGS}`, value: lateCount },
  ];

  return (
    <AppLayout>
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <PageHeader
          title="New Rep Pipeline"
          context={`${REQUIRED_TRAININGS} trainings before a rep is field-ready.`}
          action={(
            <Dialog open={addOpen} onOpenChange={(open) => {
              if (saving) return;
              setAddOpen(open);
              setSaveError(false);
            }}>
              <DialogTrigger asChild>
                <Button type="button" size="sm" className="min-h-11">
                  <Plus />
                  Add a rep
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add a rep</DialogTitle>
                </DialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="new-rep-name">Rep name</Label>
                  <Input
                    id="new-rep-name"
                    name="repName"
                    autoComplete="off"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    disabled={saving}
                  />
                </div>
                <Button type="button" disabled={!validName || saving || !user} onClick={saveName} className="min-h-11 w-full">Save</Button>
                {saveError && <p role="alert" className="text-xs text-destructive">Could not save that name.</p>}
              </DialogContent>
            </Dialog>
          )}
        />

        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {counters.map((counter) => (
            <div key={counter.label} className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs text-muted-foreground">{counter.label}</p>
              {loading ? (
                <Skeleton className="mt-2 h-8 w-10" />
              ) : (
                <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{counter.value}</p>
              )}
            </div>
          ))}
        </div>

        {loading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
            Could not load the new-rep list.
          </div>
        ) : sortedReps.length === 0 && savedNames.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Nobody in the pipe right now. New reps show up here during their first week.
          </div>
        ) : (
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <ul className="divide-y divide-border">
              {savedNames.map((rep) => (
                <li key={`saved-${rep.id}`} className="p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 break-words text-sm font-semibold text-foreground">{rep.full_name}</p>
                    <span className="shrink-0 rounded-full border border-border bg-muted/20 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                      Name saved
                    </span>
                  </div>
                </li>
              ))}
              {sortedReps.map((rep) => (
                <li key={rep.userId}>
                  <button
                    type="button"
                    onClick={() => navigate(`/app/person/${rep.userId}`)}
                    className="min-h-11 w-full p-3.5 text-left transition-colors hover:bg-muted/20"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-sm font-semibold text-foreground">{rep.name}</p>
                      <span className={cn(
                        'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                        rep.ready
                          ? 'border-primary/30 bg-primary/10 text-primary'
                          : 'border-border bg-muted/20 text-muted-foreground',
                      )}>
                        {rep.ready ? 'Field-ready' : `On T${rep.nextOpen}`}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {rep.days.map((day, index) => (
                        <span
                          key={`${day.day}-${index}`}
                          role="img"
                          title={day.title}
                          aria-label={day.title}
                          className={cn(
                            'flex h-7 w-7 items-center justify-center rounded-full border text-[9px] font-bold',
                            day.done
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-muted/20 text-muted-foreground',
                          )}
                        >
                          T{index + 1}
                        </span>
                      ))}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </AppLayout>
  );
}
