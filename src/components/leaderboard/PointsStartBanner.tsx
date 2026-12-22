import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { FLAGSHIP_ROOKIE_REWARD } from '@/config/swagRewards';
import { countdownLabel } from '@/lib/pointsSeason';

/** Re-reads the clock every minute so countdowns and the Jan 1 switch stay live. */
export function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Shown only before points start. */
export function PointsStartBanner() {
  const now = useMinuteClock();
  const left = countdownLabel(now);
  if (!left) return null;

  return (
    <section
      aria-label="Points start date"
      className="mb-4 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3"
    >
      <CalendarClock className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-bold text-foreground">{FLAGSHIP_ROOKIE_REWARD.startsLabel}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          <span className="font-semibold tabular-nums text-foreground">{left}</span> to go, AZ time. Everyone starts at 0.
        </p>
      </div>
    </section>
  );
}
