import { Link } from 'react-router-dom';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { CLIMB_THRESHOLDS_ARE_PLACEHOLDERS, CLIMB_TIERS, tierFor } from '@/config/pointsClimb';
import { useMyPoints } from '@/hooks/useMyPoints';
import { FLAGSHIP_ROOKIE_REWARD } from '@/config/swagRewards';
import { pointsStarted } from '@/lib/pointsSeason';
import { cn } from '@/lib/utils';

export function PointsClimbCard() {
  const { data, isLoading } = useMyPoints();

  if (isLoading) {
    return (
      <div className="glass-card rounded-2xl p-5 mb-5 space-y-4" aria-label="Loading your climb">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-5 w-16" />
        </div>
        <Skeleton className="h-1.5 w-full rounded-full" />
        <div className="flex flex-wrap gap-1.5">
          {CLIMB_TIERS.map((tier) => <Skeleton key={tier.key} className="h-5 w-20 rounded-full" />)}
        </div>
      </div>
    );
  }

  // Before Jan 1, 2027 (AZ) there are no official points yet: show the start date and the Day 1 prize.
  if (!pointsStarted()) {
    return (
      <section className="glass-card rounded-2xl p-4 sm:p-5 mb-5" aria-labelledby="points-climb-title">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 id="points-climb-title" className="text-sm font-bold text-foreground">Your climb</h2>
          <Link to="/app/rewards" className="text-[11px] font-semibold text-primary hover:underline">
            See rewards
          </Link>
        </div>
        <Link
          to="/app/leaderboard"
          className="block rounded-xl border border-primary/30 bg-primary/5 px-3 py-3 transition-colors hover:bg-primary/10"
        >
          <p className="text-sm font-semibold text-foreground">
            {FLAGSHIP_ROOKIE_REWARD.startsLabel} · Day 1 top rookie wins a Segway
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Everyone starts at 0. Open the leaderboard.</p>
        </Link>
      </section>
    );
  }

  if (!data) return null;

  const points = Math.max(0, Math.round(data.allTimeTotal));
  const { current, next, pointsToNext, pct } = tierFor(points);

  return (
    <section className="glass-card rounded-2xl p-4 sm:p-5 mb-5" aria-labelledby="points-climb-title">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 id="points-climb-title" className="text-sm font-bold text-foreground">Your climb</h2>
        <Link to="/app/rewards" className="text-[11px] font-semibold text-primary hover:underline">
          See rewards
        </Link>
      </div>

      {CLIMB_THRESHOLDS_ARE_PLACEHOLDERS ? (
        <>
          <p className="text-lg font-bold tabular-nums text-foreground">{points.toLocaleString()} pts</p>
          <p className="mt-1 text-xs text-muted-foreground">Tier marks coming soon</p>
        </>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3 mb-2">
            <p className="text-lg font-bold text-foreground">{current.name}</p>
            <p className="text-sm font-semibold tabular-nums text-foreground">{points.toLocaleString()} pts</p>
          </div>

          <Progress value={pct} className="h-1.5 bg-muted/30" />

          <p className="mt-2 text-xs text-muted-foreground">
            {next ? `${pointsToNext.toLocaleString()} pts to ${next.name}` : 'You reached Summit.'}
          </p>
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {CLIMB_TIERS.map((tier) => {
          const earned = !CLIMB_THRESHOLDS_ARE_PLACEHOLDERS && points >= tier.minPoints;
          return (
            <span
              key={tier.key}
              className={cn(
                'whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold leading-tight',
                earned ? 'bg-primary text-primary-foreground' : 'bg-muted/20 text-muted-foreground',
              )}
            >
              {tier.name}
            </span>
          );
        })}
      </div>
    </section>
  );
}
