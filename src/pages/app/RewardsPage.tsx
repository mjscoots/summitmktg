import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Lock } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProgressRing } from '@/components/shared/ProgressRing';
import { FLAGSHIP_ROOKIE_REWARD, SWAG_REWARDS } from '@/config/swagRewards';
import { useAuth } from '@/hooks/useAuth';
import { useNextTrainingStep } from '@/hooks/useNextTrainingStep';
import { supabase } from '@/integrations/supabase/client';
import { OBSIDIAN } from '@/lib/obsidian';
import { PRESEASON_TIERS, REWARD_TRACKS, buildMilestones, tierProgress, type Milestone } from '@/lib/preseasonRewards';
import { cn } from '@/lib/utils';

interface RewardsData {
  trainingBadges: string[];
  earnedBadges: string[];
  bestStreak: number;
  signs: number;
  points: number;
}

/** Read-only: this person's own badges, streak, signed recruits and points. */
async function loadRewards(userId: string): Promise<RewardsData> {
  const [training, badges, streak, leads, profile] = await Promise.all([
    supabase.from('user_training_achievements').select('badge_type').eq('user_id', userId),
    supabase.rpc('get_badges_for_users', { _user_ids: [userId] }),
    supabase.from('daily_login_streaks').select('current_streak, longest_streak').eq('user_id', userId).maybeSingle(),
    (supabase as any).rpc('get_my_leads'),
    supabase.from('profiles').select('cumulative_points').eq('user_id', userId).maybeSingle(),
  ]);
  const failed = training.error || badges.error || streak.error || leads.error || profile.error;
  if (failed) throw failed;
  return {
    trainingBadges: (training.data ?? []).map((row) => row.badge_type),
    earnedBadges: ((badges.data ?? []) as { badge_key: string }[]).map((row) => row.badge_key),
    bestStreak: Math.max(streak.data?.current_streak ?? 0, streak.data?.longest_streak ?? 0),
    signs: ((leads.data ?? []) as { status: string | null }[]).filter((lead) => lead.status === 'Signed' || lead.status === 'Returning').length,
    points: profile.data?.cumulative_points ?? 0,
  };
}

function MilestoneRow({ item }: { item: Milestone }) {
  const reward = SWAG_REWARDS[item.key];
  const percent = Math.round((item.current / item.target) * 100);
  return (
    <li className="px-4 py-3.5" data-milestone={item.key} data-unlocked={item.unlocked}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold leading-snug text-foreground">{item.name}</p>
          <p className="text-xs text-muted-foreground">{item.detail}</p>
        </div>
        <span className={cn('inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold', item.unlocked ? 'text-[#FF6A00]' : 'text-muted-foreground')}>
          {item.unlocked ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />}
          {item.unlocked ? 'Unlocked' : 'Locked'}
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-3">
        <div className={cn('h-1.5 flex-1 overflow-hidden rounded-full', OBSIDIAN.track)} role="progressbar" aria-valuemin={0} aria-valuemax={item.target} aria-valuenow={item.current} aria-label={item.name}>
          <div className={cn('h-full rounded-full', item.unlocked ? 'bg-[#FF6A00]' : 'bg-white/40 [.light_&]:bg-foreground/40')} style={{ width: `${percent}%` }} />
        </div>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">{item.current} / {item.target}</span>
      </div>
      {reward && !reward.placeholder && reward.reward !== 'Coming soon' && (
        <p className="mt-2 text-xs font-medium text-foreground">Reward: {reward.reward}</p>
      )}
    </li>
  );
}

export function RewardsContent({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  const next = useNextTrainingStep();
  const rewards = useQuery({
    queryKey: ['preseason-rewards', user?.id],
    queryFn: () => loadRewards(user!.id),
    enabled: Boolean(user?.id),
  });

  const loading = rewards.isLoading || next.pitch.isLoading;
  const milestones = rewards.data
    ? buildMilestones({
        pitchPassed: next.pitchPassed,
        pitchTotal: next.pitch.chapters.length,
        manualDone: next.manual.completedCount,
        manualTotal: next.manual.totalCount,
        trainingBadges: rewards.data.trainingBadges,
        bestStreak: rewards.data.bestStreak,
        signs: rewards.data.signs,
        earnedBadges: rewards.data.earnedBadges,
      })
    : [];
  const progress = tierProgress(milestones);

  return (
    <>
      {embedded ? (
        <section id="rewards" aria-label="Rewards" className="mt-8 scroll-mt-4" data-leaderboard-rewards>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Rewards</h2>
          <p className="text-sm text-muted-foreground">Pre-season progress, from your real numbers.</p>
        </section>
      ) : null}
      <main className={cn('mx-auto min-w-0 min-h-full w-full max-w-full overflow-x-hidden px-4 py-4 sm:max-w-3xl sm:px-6 sm:py-6', OBSIDIAN.page)}>
        {!embedded && <PageHeader title="Rewards" context="Pre-season progress, from your real numbers." className="border-none pb-0" />}

        {rewards.isError ? (
          <p className={cn('mt-4 px-4 py-8 text-center text-sm text-muted-foreground', OBSIDIAN.card)}>Could not load your rewards. Pull down to refresh or try again in a moment.</p>
        ) : loading ? (
          <div className="mt-4 space-y-3" aria-busy="true" aria-label="Loading rewards">
            <div className={cn('h-40 animate-pulse', OBSIDIAN.card)} />
            <div className={cn('h-48 animate-pulse', OBSIDIAN.card)} />
            <div className={cn('h-48 animate-pulse', OBSIDIAN.card)} />
          </div>
        ) : (
          <>
            <section aria-label="Pre-season tier" className={cn('mt-4 p-4 sm:p-5', OBSIDIAN.card)}>
              <div className="flex items-center gap-4 sm:gap-6">
                <ProgressRing percent={progress.percent} size={104} label={`${progress.percent}% of pre-season milestones`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FF6A00]">Pre-season tier</p>
                  <p className="mt-0.5 text-2xl font-bold leading-tight tracking-tight text-foreground">{progress.tier ? progress.tier.name : 'Not ranked yet'}</p>
                  <p className="text-sm text-muted-foreground">
                    {progress.tier ? progress.tier.tagline : 'Unlock milestones to reach Bronze'}
                  </p>
                  <p className="mt-2 text-xs tabular-nums text-muted-foreground">
                    {progress.unlocked} of {progress.total} milestones unlocked
                    {progress.next ? ` · ${progress.next.at - progress.percent}% to ${progress.next.name}` : ''}
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">{rewards.data!.points.toLocaleString()} points earned</p>
                </div>
              </div>
              <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Tiers">
                {PRESEASON_TIERS.map((tier) => {
                  const reached = progress.percent >= tier.at;
                  return (
                    <li key={tier.key} data-tier={tier.key} data-reached={reached} className="min-w-0">
                      <span className={cn('block h-1 rounded-full', reached ? 'bg-[#FF6A00]' : OBSIDIAN.track)} />
                      <span className={cn('mt-1.5 block truncate text-[11px] font-semibold', reached ? 'text-foreground' : 'text-muted-foreground')}>{tier.name}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">{tier.tagline}</span>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section aria-label="Day 1 rookie prize" className={cn('mt-3 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between', OBSIDIAN.card)}>
              <div className="min-w-0">
                <p className={OBSIDIAN.eyebrow}>{FLAGSHIP_ROOKIE_REWARD.headline}</p>
                <h2 className="mt-1 text-base font-semibold leading-snug text-foreground">Rookie with the most points on Day 1 wins a Segway</h2>
                <p className="text-xs text-muted-foreground">Points start January 1, 2027 (AZ time)</p>
              </div>
              <Link to="/app/leaderboard" className={cn('inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold text-foreground', OBSIDIAN.hairline, OBSIDIAN.cardHover)}>
                See the leaderboard<ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </section>

            {REWARD_TRACKS.map((track) => {
              const items = milestones.filter((item) => item.track === track.key);
              if (items.length === 0) return null;
              return (
                <section key={track.key} aria-label={track.label} className={cn('mt-3 overflow-hidden', OBSIDIAN.card)} data-track={track.key}>
                  <div className={cn('flex items-baseline justify-between gap-3 border-b px-4 py-3', OBSIDIAN.hairline)}>
                    <h2 className="text-sm font-semibold text-foreground">{track.label}</h2>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{items.filter((item) => item.unlocked).length} of {items.length} unlocked</span>
                  </div>
                  <ul className={OBSIDIAN.divide}>
                    {items.map((item) => <MilestoneRow key={item.key} item={item} />)}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </main>
    </>
  );
}

export default function RewardsPage() {
  return <RewardsContent />;
}
