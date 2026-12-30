import { loadCurrentLeaderboard } from '@/lib/leaderboardRank';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useRookieView } from '@/contexts/RookieViewContext';
import { NewVideoBanner } from '@/components/dashboard/NewVideoBanner';
import { useMyPoints } from '@/hooks/useMyPoints';
import { AnnouncementBox } from '@/components/dashboard/AnnouncementBox';
import { StreakCelebration } from '@/components/training/StreakCelebration';
import { useStreak } from '@/hooks/useStreak';
import { CommandCenterHeader } from '@/components/dashboard/CommandCenterHeader';
import { PointsClimbCard } from '@/components/dashboard/PointsClimbCard';
import { QuickActions } from '@/components/dashboard/QuickActions';
import { OnboardingQuest } from '@/components/dashboard/OnboardingQuest';
import { ContinueLearning } from '@/components/dashboard/ContinueLearning';
import { ContinueWatchingCard } from '@/components/dashboard/ContinueWatchingCard';
import { TodoList } from '@/components/dashboard/TodoList';
import { OnboardTeamCard } from '@/components/dashboard/OnboardTeamCard';
import { isManagerOrAbove } from '@/lib/roles';
import { DashboardFunnelTracker } from '@/components/dashboard/DashboardFunnelTracker';
import { OnboardingAlert } from '@/components/dashboard/OnboardingAlert';
import { MyPointsDashboard } from '@/components/points/MyPointsDashboard';
import { EarningsWidget } from '@/components/dashboard/EarningsWidget';
import { PointSystemModal } from '@/components/points/PointSystemModal';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, CheckCircle, Clock, Flame, MessageSquare, Target, BookOpen, Gift, Zap, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { lazy, Suspense } from 'react';

const DownlineGrowthCalculator = lazy(() => import("@/components/DownlineGrowthCalculator"));
import { toast } from 'sonner';
import { useMyTeam } from '@/hooks/useMyTeam';
import { ListTodo, GitBranch } from 'lucide-react';
import { StreakCard, NextActionCard, MovementCard, type MovementRow } from '@/components/dashboard/HomeCockpit';
import { OBSIDIAN } from '@/lib/obsidian';

function DashboardSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 animate-fade-in">
      <div className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-4">
        <Skeleton className="h-7 w-56" />
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-[var(--radius)] border border-border bg-card p-3 space-y-2">
              <Skeleton className="h-4 w-4 mx-auto" />
              <Skeleton className="h-6 w-10 mx-auto" />
              <Skeleton className="h-2 w-12 mx-auto" />
            </div>
          ))}
        </div>
      </div>
      {Array.from({ length: 2 }).map((_, card) => (
        <div key={card} className="rounded-[var(--radius)] border border-border bg-card p-5 space-y-3">
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * Dec 16 owner review: home shows only the welcome card, announcements,
 * continue learning and the to do list. Everything else below stays in code
 * behind this switch and is not rendered.
 */
const SHOW_LEGACY_HOME = false;

/** Dec 24 2026: Today's next action is the one training call to action on Home, so this list stays in code, hidden. */
const SHOW_CONTINUE_LEARNING = false;

/**
 * #1240: the Mar 30 2026 home (commit a311ffb3), restored as the Pest home.
 * Only changes from that file: no AppLayout wrapper and no GuidedTour, because
 * DashboardPage already provides the layout and the new onboarding flow.
 */
export function ClassicDashboard() {
  const navigate = useNavigate();
  const { role, profile, user, isLoading } = useAuth();
  const { isImpersonating, impersonatedUser } = useRookieView();
  const { streakData, showStreakCelebration, clearStreakCelebration, getStreakMessage, newMilestone, clearMilestone } = useStreak();
  const { data: pointsData, isLoading: pointsLoading } = useMyPoints();
  const [showPoints, setShowPoints] = useState(false);
  const [showPointSystem, setShowPointSystem] = useState(false);
  const [trainingComplete, setTrainingComplete] = useState(false);
  const [challengeData, setChallengeData] = useState<any>(null);
  const [dashboardView, setDashboardView] = useState<'todo' | 'funnel'>('todo');
  const [chatMsgCount, setChatMsgCount] = useState(0);
  const [leaderboardRank, setLeaderboardRank] = useState<number | null>(null);
  // null until this week's standings land, so the card shows a quiet skeleton instead of an empty board.
  const [movement, setMovement] = useState<MovementRow[] | null>(null);

  const isManager = !isImpersonating && (role === 'manager' || role === 'admin' || role === 'owner');
  const canInvite = !isImpersonating && isManagerOrAbove(role);
  const displayName = isImpersonating && impersonatedUser ? impersonatedUser.full_name : profile?.full_name;
  const firstName = displayName?.split(' ')[0] || 'there';
  const { team, theme } = useMyTeam();

  // Check training completion
  useEffect(() => {
    // Only the hidden Continue Learning list needs this read.
    if (!user || !SHOW_CONTINUE_LEARNING) return;
    const check = async () => {
      try {
        const { data: courses } = await supabase
          .from('training_courses')
          .select('id, target_role, training_modules ( id, training_lessons ( id, is_active ) )')
          .eq('is_active', true);

        const lessonIds = new Set<string>();
        (courses || []).forEach((course: any) => {
          if (course.target_role !== null && course.target_role !== 'rookie') return;
          course.training_modules?.forEach((mod: any) => {
            mod.training_lessons?.forEach((l: any) => {
              if (l.is_active !== false) lessonIds.add(l.id);
            });
          });
        });

        const { count } = await supabase
          .from('lesson_progress')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .not('completed_at', 'is', null);

        setTrainingComplete((count || 0) >= lessonIds.size && lessonIds.size > 0);
      } catch {
        setTrainingComplete(false);
      }
    };
    check();
  }, [user]);

  // Fetch today's chat message count + leaderboard rank
  useEffect(() => {
    if (!user) return;
    const fetchChatCount = async () => {
      try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const { count } = await supabase
          .from('chat_messages')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('is_ai', false)
          .gte('created_at', today.toISOString());
        setChatMsgCount(count || 0);
      } catch {}
    };

    const fetchRank = async () => {
      try {
        const data = await loadCurrentLeaderboard();
        setMovement((data as MovementRow[] | null) ?? []);
        if (data) {
          const myEntry = data.find((e: any) => e.user_id === user.id);
          if (myEntry && Number(myEntry.total_points) > 0) setLeaderboardRank(Number(myEntry.rank));
        }
      } catch { setMovement([]); }
    };

    fetchRank();
    // The chat count feeds only the hidden legacy home, so it is not requested for the current one.
    if (!SHOW_LEGACY_HOME) return;
    fetchChatCount();
    const interval = setInterval(fetchChatCount, 15_000);
    return () => clearInterval(interval);
  }, [user?.id]);

  // Fetch daily challenge
  const fetchChallenge = useCallback(async () => {
    if (!user) return;
    try {
      const { data: raw } = await (supabase.rpc as any)('get_daily_challenge', { _user_id: user.id });
      if (raw?.all_complete && !challengeData?.all_complete) {
        toast.success(`Daily Challenge complete! +${raw.bonus_points} pts bonus!`);
      }
      setChallengeData(raw);
    } catch {}
  }, [user, challengeData?.all_complete]);

  useEffect(() => {
    // The daily challenge shows only on the hidden legacy home.
    if (!SHOW_LEGACY_HOME) return;
    fetchChallenge();
    const interval = setInterval(fetchChallenge, 30_000);
    return () => clearInterval(interval);
  }, [fetchChallenge]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const hoursToday = pointsData ? pointsData.timeTodayMinutes / 60 : 0;
  const eliteGoal = 5;
  const elitePercent = Math.min((hoursToday / eliteGoal) * 100, 100);
  const momentumLevel = hoursToday < 1 ? 'Cold' : hoursToday < 2 ? 'Warming Up' : hoursToday < 4 ? 'Locked In' : 'Elite';

  const dailyPointsEarned = pointsData
    ? pointsData.capsToday.hours.earned + pointsData.capsToday.chat.earned + pointsData.capsToday.lesson.earned + pointsData.capsToday.video.earned + pointsData.capsToday.manual.earned
    : 0;

  const challengeCompleted = challengeData?.objectives?.filter((o: any) => o.complete).length || 0;
  const challengeTotal = challengeData?.objectives?.length || 3;

  const OBJECTIVE_ICONS: Record<string, typeof Clock> = { training: Clock, chat: MessageSquare, lessons: BookOpen };
  const OBJECTIVE_COLORS: Record<string, string> = { training: 'text-primary', chat: 'text-blue-400', lessons: 'text-primary' };

  return (
    <div className={cn('min-w-0 max-w-full overflow-x-hidden min-h-full', OBSIDIAN.page)}>
      {/* Children carry their own bottom margins; the stack owns the spacing so every gap is equal. */}
      <div className="max-w-5xl mx-auto px-4 pt-4 pb-[calc(84px_+_env(safe-area-inset-bottom,0px))] sm:pt-6 lg:pb-6 space-y-3 [&>*]:!mb-0 animate-fade-in relative z-10">
        <OnboardingAlert />

        {/* Dec 30 2026: daily streak and welcome at the top of Home. */}
        <div data-home-streak-top>
          <StreakCard current={Number(streakData.currentStreak) || 0} longest={Math.max(Number(streakData.longestStreak) || 0, Number(streakData.currentStreak) || 0)} lastLoginDate={streakData.lastLoginDate} />
        </div>

        {/* Welcome header strip: the same for a rookie and a leader. Team crests are no longer shown. */}
        <header className={cn('relative overflow-hidden px-4 py-3.5', OBSIDIAN.card)} data-home-header>
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px]" style={{ backgroundColor: theme.accent }} />
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <h1 className="min-w-0 text-xl font-semibold tracking-tight text-foreground">Welcome back, {firstName}</h1>
          </div>
          <dl className={cn('mt-3 grid grid-cols-3 gap-3 border-t pt-3', OBSIDIAN.hairline)}>
            {[
              { value: pointsData ? `${dailyPointsEarned}` : '-', label: 'Pts today' },
              { value: pointsData ? `${hoursToday.toFixed(1)}h` : '-', label: 'Training' },
              { value: leaderboardRank ? `#${leaderboardRank}` : '-', label: 'Rank' },
            ].map(({ value, label }) => (
              <div key={label} className="min-w-0">
                <dd className={cn('text-lg font-bold leading-tight tabular-nums text-foreground', pointsLoading && !pointsData && 'animate-pulse text-muted-foreground')}>{value}</dd>
                <dt className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
              </div>
            ))}
          </dl>
        </header>

        <NewVideoBanner />

        <NextActionCard />

        <MovementCard rows={movement} myUserId={user?.id} />

        {canInvite && <OnboardTeamCard />}

        <AnnouncementBox />

        {SHOW_CONTINUE_LEARNING && pointsData && <ContinueLearning data={pointsData} isComplete={trainingComplete} />}

        <TodoList />

        {SHOW_LEGACY_HOME && (
          <>
        {isManager ? (
          <CommandCenterHeader />
        ) : (
          /* ── HERO CARD ── */
          <div className="glass-card rounded-2xl p-5 mb-5 relative overflow-hidden">
            {/* Gradient glow behind hero */}
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: 'var(--gradient-primary)' }} />
            <div className="absolute -bottom-16 -left-16 w-40 h-40 rounded-full opacity-10 blur-2xl pointer-events-none" style={{ background: 'hsl(263 84% 58%)' }} />
            
            <h1 className="text-xl font-black uppercase tracking-tight text-foreground leading-tight mb-1 relative z-10">
              Welcome back, <span className="gradient-text">{firstName}</span>
            </h1>
            <p className="text-xs text-muted-foreground mb-4 relative z-10">
              Complete training. Build momentum.
            </p>

            {/* Hero stats row */}
            {pointsData && (
              <div className="grid grid-cols-4 gap-2.5 relative z-10">
                {[
                  { icon: Flame, value: `${dailyPointsEarned}`, label: 'PTS TODAY', color: 'text-primary', glow: 'hsl(216 89% 53% / 0.15)' },
                  { icon: Clock, value: `${hoursToday.toFixed(1)}h`, label: 'TRAINING', color: 'text-primary', glow: 'hsl(217 91% 60% / 0.15)' },
                  { icon: Trophy, value: leaderboardRank ? `#${leaderboardRank}` : '—', label: 'RANK', color: 'text-primary', glow: 'hsl(216 89% 53% / 0.12)' },
                  { icon: TrendingUp, value: `${pointsData.currentStreak}`, label: 'STREAK', color: 'text-primary', glow: 'hsl(25 95% 53% / 0.12)' },
                ].map(({ icon: Icon, value, label, color, glow }) => (
                  <div
                    key={label}
                    className="rounded-xl p-2.5 text-center group hover:-translate-y-0.5 transition-all duration-250 border border-border/20"
                    style={{ background: `linear-gradient(180deg, hsl(230 20% 10%), hsl(230 20% 7%))`, boxShadow: `0 0 20px -8px ${glow}` }}
                  >
                    <Icon className={cn("w-3.5 h-3.5 mx-auto mb-1", color)} />
                    <p className="text-lg font-bold text-foreground tabular-nums leading-tight animate-count-up">{value}</p>
                    <p className="text-[7px] text-muted-foreground uppercase font-semibold tracking-wider mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}


        <PointsClimbCard />

        {/* Continue Watching */}
        <ContinueWatchingCard />

        {/* Mission Board Toggle: To-Do / Funnel Tracker */}
        {isManager && (
          <div className="flex gap-1 mb-2">
            <button
              onClick={() => setDashboardView('todo')}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all duration-250",
                dashboardView === 'todo'
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ListTodo className="w-3.5 h-3.5" />
              Missions
            </button>
            <button
              onClick={() => setDashboardView('funnel')}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all duration-250",
                dashboardView === 'funnel'
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <GitBranch className="w-3.5 h-3.5" />
              Funnel Tracker
            </button>
          </div>
        )}
        {dashboardView === 'funnel' && isManager ? <DashboardFunnelTracker /> : null}

        {/* See My Points — glass card */}
        <button
          onClick={() => setShowPoints(true)}
          className="w-full mb-5 px-4 py-3 glass-card rounded-xl flex items-center gap-2.5 glass-card-hover group"
        >
          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'var(--gradient-gold)' }}>
            <Trophy className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-sm font-bold text-foreground">My Points</span>
          <span className="text-xs text-muted-foreground ml-auto group-hover:text-foreground transition-colors">View →</span>
        </button>

        {/* ── TODAY'S DASHBOARD ── */}
        {pointsData ? (
          <div className="glass-card rounded-2xl p-5 mb-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: 'var(--gradient-primary)' }}>
                <Zap className="w-3 h-3 text-white" />
              </div>
              <h2 className="text-sm font-bold text-foreground">Today's Progress</h2>
              <span className={cn("ml-auto text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider",
                hoursToday < 1 ? "bg-muted/40 text-muted-foreground" :
                hoursToday < 2 ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                hoursToday < 4 ? "bg-primary/10 text-primary border border-primary/20" :
                "bg-primary/10 text-primary border border-primary/20"
              )}>
                {momentumLevel}
              </span>
            </div>

            {/* Elite progress bar */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-muted-foreground">Elite Goal</span>
                <span className="text-[10px] text-muted-foreground tabular-nums">{hoursToday.toFixed(1)} / {eliteGoal}h</span>
              </div>
              <div className="progress-track">
                <div
                  className={cn("progress-fill", elitePercent === 100 && "!bg-none")}
                  style={{
                    width: `${elitePercent}%`,
                    ...(elitePercent === 100 ? { background: 'var(--gradient-gold)' } : {}),
                  }}
                />
              </div>
            </div>

            {/* Daily Challenge */}
            {challengeData && (
              <div className={cn("p-3.5 rounded-xl border", challengeData.all_complete ? "bg-success/5 border-success/20" : "bg-muted/10 border-border/30")}>
                <div className="flex items-center gap-2 mb-2.5">
                  <Target className={cn("w-3.5 h-3.5", challengeData.all_complete ? "text-success" : "text-muted-foreground")} />
                  <span className="text-xs font-bold text-foreground">Daily Challenge</span>
                  <span className={cn("ml-auto text-[10px] font-semibold",
                    challengeData.all_complete ? "text-success" : "text-muted-foreground"
                  )}>{challengeCompleted}/{challengeTotal}</span>
                </div>
                <div className="space-y-2">
                  {challengeData.objectives?.map((obj: any) => {
                    const Icon = OBJECTIVE_ICONS[obj.type] || Target;
                    const color = OBJECTIVE_COLORS[obj.type] || 'text-primary';
                    const percent = Math.min((obj.current / obj.target) * 100, 100);
                    return (
                      <div key={obj.type} className="flex items-center gap-2.5">
                        <div className={cn("shrink-0", obj.complete ? "text-success" : color)}>
                          {obj.complete ? <CheckCircle className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className={cn("text-[11px] font-medium", obj.complete ? "text-success line-through" : "text-foreground")}>{obj.label}</span>
                            <span className="text-[10px] text-muted-foreground tabular-nums">
                              {obj.type === 'training' ? `${Math.round(obj.current)}/${obj.target}m` : `${obj.current}/${obj.target}`}
                            </span>
                          </div>
                          <div className="progress-track mt-1">
                            <div className={cn("h-full rounded-full transition-all duration-700", obj.complete ? "bg-success" : "")} style={{ width: `${percent}%`, ...(!obj.complete ? { background: 'var(--gradient-primary)' } : {}) }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {challengeData.all_complete && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-success">
                    <Gift className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-semibold">+{challengeData.bonus_points} pts earned!</span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : pointsLoading ? (
          <div className="glass-card rounded-2xl p-5 mb-5 space-y-3">
            <Skeleton className="h-4 w-24" />
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-xl bg-muted/20 p-3 space-y-2">
                  <Skeleton className="h-3 w-3 mx-auto" />
                  <Skeleton className="h-6 w-10 mx-auto" />
                  <Skeleton className="h-2 w-8 mx-auto" />
                </div>
              ))}
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        ) : null}

        {/* Earnings Widget */}
        <EarningsWidget />

        {/* Onboarding Quest (Rookie only) */}
        {!isManager && <OnboardingQuest />}

        {/* Downline Growth Calculator */}
        {isManager && (
          <Suspense fallback={<div className="py-8 text-center text-muted-foreground text-sm">Loading calculator...</div>}>
            <DownlineGrowthCalculator />
          </Suspense>
        )}
          </>
        )}
      </div>

      {showStreakCelebration && streakData.currentStreak > 0 && (
        <StreakCelebration
          streak={streakData.currentStreak}
          milestone={newMilestone}
          message={getStreakMessage()}
          onComplete={() => { clearStreakCelebration(); clearMilestone(); }}
        />
      )}

      {showPoints && <MyPointsDashboard open={showPoints} onOpenChange={setShowPoints} />}
      {showPointSystem && <PointSystemModal open={showPointSystem} onOpenChange={setShowPointSystem} />}
    </div>
  );
}

