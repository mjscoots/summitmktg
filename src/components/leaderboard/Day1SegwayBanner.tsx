import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { day1Status, pointsStarted, type Day1Row } from '@/lib/pointsSeason';
import { useMinuteClock } from '@/components/leaderboard/PointsStartBanner';

function rookieName(row: Day1Row): string {
  return row.nickname || row.full_name?.split(' ')[0] || 'A rookie';
}

/** The Day 1 rookie prize: before Jan 1 a call to lock in, then the live race, then the final result. */
export function Day1SegwayBanner() {
  const { user } = useAuth();
  const now = useMinuteClock();
  const started = pointsStarted(now);
  const [rows, setRows] = useState<Day1Row[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!started) return;
    let active = true;
    const load = async () => {
      const { data, error } = await (supabase as any).rpc('get_day1_rookie_leaderboard');
      if (!active) return;
      if (!error && Array.isArray(data)) setRows(data as Day1Row[]);
      setLoaded(true);
    };
    void load();
    const id = setInterval(load, 60_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [started]);

  const status = day1Status(rows, user?.id, now);
  const leaderNames = status.leaders.map(rookieName).join(', ');
  const leaderPts = `${status.leaderPoints.toLocaleString()} pts`;

  let line = 'Everyone starts at 0 on Jan 1. Lock in for Day 1.';
  if (status.phase !== 'before') {
    if (!loaded) line = 'Loading the Day 1 standings.';
    else if (status.leaders.length === 0) {
      line = status.phase === 'final' ? 'No rookie scored on Day 1.' : 'No rookie has scored yet. The first points take the lead.';
    } else if (status.phase === 'final') {
      line = status.leaders.length > 1 ? `Tied for #1: ${leaderNames} with ${leaderPts}` : `Winner: ${leaderNames} with ${leaderPts}`;
    } else {
      line = status.leaders.length > 1 ? `Tied for #1: ${leaderNames} with ${leaderPts}` : `#1 right now: ${leaderNames} with ${leaderPts}`;
    }
  }

  let mineLine: string | null = null;
  if (status.phase !== 'before' && loaded && status.mine) {
    if (status.mine.holdsFirst) {
      mineLine = status.phase === 'final' ? 'You finished Day 1 at #1.' : 'You hold #1. Keep it.';
    } else if (status.leaders.length > 0) {
      mineLine = status.phase === 'final'
        ? `You finished ${status.mine.behind.toLocaleString()} pts behind #1.`
        : `You are ${status.mine.behind.toLocaleString()} pts behind #1.`;
    }
  }

  return (
    <section
      aria-label="Day 1 rookie prize"
      className="mb-4 rounded-xl border border-primary/40 bg-card px-4 py-4"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15">
          <Trophy className="h-5 w-5 text-primary" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="inline-flex rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
            {status.phase === 'final' ? 'Day 1 Rookie Prize · Final result' : 'Day 1 Rookie Prize'}
          </p>
          <h2 className="mt-2 text-base font-bold leading-snug text-foreground">
            Rookie with the most points on Day 1 wins a Segway
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{line}</p>
          {mineLine && <p className="mt-1 text-sm font-semibold text-primary">{mineLine}</p>}
        </div>
      </div>
    </section>
  );
}
