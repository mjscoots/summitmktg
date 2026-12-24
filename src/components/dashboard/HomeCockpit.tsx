import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Check, Flame, Target } from 'lucide-react';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { TeamCrestBadge } from '@/components/shared/TeamCrestBadge';
import { useAuth } from '@/hooks/useAuth';
import { useNextTrainingStep } from '@/hooks/useNextTrainingStep';
import { POINTS_START_ISO } from '@/config/swagRewards';
import { getDisplayName } from '@/lib/hierarchyUtils';
import { hasProfilePhoto } from '@/lib/inviteFunnel';
import { OBSIDIAN } from '@/lib/obsidian';
import { getTeamTheme } from '@/lib/teamThemes';
import { cn } from '@/lib/utils';

/** Today's date as the person's own calendar day, the same day the streak is counted on. */
const localToday = () => new Date().toLocaleDateString('en-CA');

interface StreakCardProps {
  current: number;
  longest: number;
  lastLoginDate: string | null;
}

/** The real daily streak: days in a row, best run, and whether today already counts. */
export function StreakCard({ current, longest, lastLoginDate }: StreakCardProps) {
  // The saved day is the person's own calendar day; a visit recorded this minute is stamped with the UTC day.
  const activeToday = lastLoginDate !== null && (lastLoginDate === localToday() || lastLoginDate === new Date().toISOString().slice(0, 10));
  return (
    <section aria-label="Daily streak" className={cn('flex items-center gap-4 p-4', OBSIDIAN.card)}>
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', OBSIDIAN.inset)}>
        <Flame className={cn('h-5 w-5', current > 0 ? 'text-[#FF6A00]' : 'text-muted-foreground')} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={OBSIDIAN.eyebrow}>Daily streak</p>
        <p className="mt-0.5 text-2xl font-bold leading-none tabular-nums text-foreground">
          {current} <span className="text-sm font-medium text-muted-foreground">{current === 1 ? 'day' : 'days'}</span>
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={cn('inline-flex items-center gap-1 text-xs font-semibold', activeToday ? 'text-[#FF6A00]' : 'text-muted-foreground')}>
          {activeToday && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          {activeToday ? 'Active today' : 'Not counted today yet'}
        </p>
        <p className="mt-1 text-xs tabular-nums text-muted-foreground">Longest {longest} {longest === 1 ? 'day' : 'days'}</p>
      </div>
    </section>
  );
}

/** One primary thing to do today: add a photo first, otherwise the next unfinished training step. */
export function NextActionCard() {
  const { profile } = useAuth();
  const next = useNextTrainingStep();
  const needsPhoto = Boolean(profile) && !hasProfilePhoto(profile?.avatar_url);
  const loading = !needsPhoto && next.pitch.isLoading;
  const Icon = needsPhoto ? Camera : Target;
  const title = needsPhoto ? 'Upload Profile Photo' : next.title;
  const context = needsPhoto ? 'Your photo puts you on the Active Roster' : `${next.context} · ${next.caption}`;
  const route = needsPhoto ? '/app/profile' : next.route;
  const label = needsPhoto ? 'Upload' : next.label;

  return (
    <section aria-label="Today's next action" aria-busy={loading || undefined} className={cn('p-4', OBSIDIAN.card)}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF6A00]">Today's next action</p>
      {loading ? (
        <div className="mt-3 space-y-2" aria-hidden="true">
          <div className="h-5 w-2/3 animate-pulse rounded bg-white/[0.06]" />
          <div className="h-11 w-full animate-pulse rounded-lg bg-white/[0.04]" />
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#FF6A00]', OBSIDIAN.inset)}>
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="line-clamp-2 text-[17px] font-semibold leading-snug text-foreground">{title}</p>
              <p className="truncate text-sm text-muted-foreground">{context}</p>
            </div>
          </div>
          <Link to={route} className={cn('inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-5 text-[15px] font-semibold transition-colors sm:min-w-[150px]', OBSIDIAN.primary)}>
            {label}<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}

export interface MovementRow {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  team_name: string | null;
  total_points: number | string | null;
  rank: number | string | null;
}

/** This week's real top five. Before anyone has points it says so instead of listing zeros. */
export function MovementCard({ rows, myUserId }: { rows: MovementRow[] | null; myUserId?: string }) {
  const scored = (rows ?? []).filter((row) => Number(row.total_points) > 0).slice(0, 5);
  const beforeStart = Date.now() < new Date(POINTS_START_ISO).getTime();
  return (
    <section aria-label="Live pre-season movement" className={cn('overflow-hidden', OBSIDIAN.card)}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <p className={OBSIDIAN.eyebrow}>Live pre-season movement</p>
        <span className="text-[11px] text-muted-foreground">This week</span>
      </div>
      {rows === null ? (
        <div className="space-y-2 px-4 py-3" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-9 animate-pulse rounded-lg bg-white/[0.04]" />)}
        </div>
      ) : scored.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          {beforeStart ? 'Points start January 1, 2027 (AZ time). The top five shows here as soon as reps earn.' : 'No points yet this week. The first rep to earn takes the top spot.'}
        </p>
      ) : (
        <ol className={cn('mt-2', OBSIDIAN.divide)}>
          {scored.map((row, index) => (
            <li key={row.user_id} className={cn('flex items-center gap-3 px-4 py-2.5', row.user_id === myUserId && 'bg-white/[0.03]')}>
              <span className={cn('w-5 shrink-0 text-center text-sm font-semibold tabular-nums', index === 0 ? 'text-[#FF6A00]' : 'text-muted-foreground')}>{index + 1}</span>
              <UserAvatar avatarUrl={row.avatar_url} fullName={row.full_name || 'Unnamed'} size="sm" className="h-8 w-8 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold text-foreground">{getDisplayName(row.full_name || '') || 'Unnamed'}</span>
                <TeamCrestBadge theme={getTeamTheme(row.team_name ? { name: row.team_name } : null)} size="xs" className="self-start" />
              </span>
              <span className="shrink-0 text-sm font-bold tabular-nums text-foreground">
                {Number(row.total_points).toLocaleString()} <span className="text-[11px] font-medium text-muted-foreground">pts</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <Link to="/app/leaderboard" className={cn('flex min-h-11 items-center justify-between gap-2 border-t px-4 text-sm font-semibold text-foreground transition-colors hover:bg-white/[0.03]', OBSIDIAN.hairline)}>
        Full Leaderboard<ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </Link>
    </section>
  );
}
