import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { TrainingLeaderboard } from '@/components/leaderboard/TrainingLeaderboard';
import { StreakLeaderboard } from '@/components/leaderboard/StreakLeaderboard';
import { RecruitingLeaderboard } from '@/components/leaderboard/RecruitingLeaderboard';
import { WeekPaceStrip } from '@/components/leaderboard/WeekPaceStrip';
import { TeamBattles } from '@/components/leaderboard/TeamBattles';
import { SeasonBanner } from '@/components/leaderboard/SeasonBanner';
import { HallOfFame } from '@/components/leaderboard/HallOfFame';

import { Trophy, Flame, Calendar, Info, Mountain, Users, Target, Crown, ChevronRight } from 'lucide-react';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { PointSystemModal } from '@/components/points/PointSystemModal';
import { isManagerOrAbove } from '@/lib/roles';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { WorkspaceLeaderboard } from '@/components/leaderboard/WorkspaceLeaderboard';
import { SelfReportedWeek } from '@/components/leaderboard/SelfReportedWeek';
import { PageHeader } from '@/components/layout/PageHeader';
import { FiberBoardToday } from '@/components/fiber/FiberBoardToday';

type LeaderboardTab = 'overall' | 'weekly' | 'sales' | 'streak' | 'recruiting' | 'hof';

/** Owner request Dec 16: Sales this week stays visible but grayed out and cannot be picked. */
const DISABLED_TABS: ReadonlySet<LeaderboardTab> = new Set(['sales']);
/** Owner request Dec 16: Recruiting is not rendered. RecruitingLeaderboard stays in code. */
const HIDDEN_TABS: ReadonlySet<LeaderboardTab> = new Set(['recruiting']);



export default function LeaderboardPage() {
  const [pickedTab, setPickedTab] = useState<LeaderboardTab>('weekly');
  // "Sales this week" is shown but disabled and "Recruiting" is hidden; neither can be the open tab.
  const activeTab: LeaderboardTab = DISABLED_TABS.has(pickedTab) || HIDDEN_TABS.has(pickedTab) ? 'weekly' : pickedTab;
  const setActiveTab = (tab: LeaderboardTab) => {
    if (!DISABLED_TABS.has(tab) && !HIDDEN_TABS.has(tab)) setPickedTab(tab);
  };
  const [scope, setScope] = useState<'summit' | 'team'>('summit');
  const { role } = useAuth();
  const { active, activeVertical } = useWorkspace();
  const isPest = activeVertical === 'Pest';
  const [showPointSystem, setShowPointSystem] = useState(false);
  const [showTabScrollCue, setShowTabScrollCue] = useState(true);

  const handleTabScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const { scrollLeft, scrollWidth, clientWidth } = event.currentTarget;
    setShowTabScrollCue(scrollLeft + clientWidth < scrollWidth - 1);
  };

  const isManager = isManagerOrAbove(role);


  const TAB_META: Record<LeaderboardTab, { subtitle: string; icon: React.ReactNode }> = {
    weekly: {
      subtitle: 'Includes managers & rookies',
      icon: (
        <span className="inline-flex items-center gap-0.5">
          <Mountain className="w-3 h-3 text-primary" />
          <Mountain className="w-3 h-3 text-success -ml-1.5" />
        </span>
      ),
    },
    sales: {
      subtitle: 'Self-reported, reconciled monthly',
      icon: <Target className="w-3.5 h-3.5 text-primary" />,
    },
    overall: {
      subtitle: 'Includes managers & rookies · All time',
      icon: (
        <span className="inline-flex items-center gap-0.5">
          <Mountain className="w-3 h-3 text-primary" />
          <Mountain className="w-3 h-3 text-success -ml-1.5" />
        </span>
      ),
    },
    streak: {
      subtitle: 'Includes everyone',
      icon: <Users className="w-3.5 h-3.5 text-primary" />,
    },
    recruiting: {
      subtitle: 'Signed leads this month',
      icon: <Target className="w-3.5 h-3.5 text-primary" />,
    },
    hof: {
      subtitle: 'Past seasons · frozen results',
      icon: <Crown className="w-3.5 h-3.5 text-[#D4AF37]" />,
    },
  };


  const TABS: { id: LeaderboardTab; label: string; icon: typeof Trophy }[] = [
    { id: 'weekly', label: 'Week', icon: Calendar },
    { id: 'overall', label: 'Season', icon: Trophy },
    { id: 'sales', label: 'Sales this week', icon: Target },
    { id: 'streak', label: 'Streaks', icon: Flame },
    { id: 'recruiting', label: 'Recruiting', icon: Target },
    { id: 'hof', label: 'Hall of Fame', icon: Crown },

  ];


  const meta = TAB_META[activeTab];

  return (
    <AppLayout>
      <div className="phone-bar-clear h-full overflow-y-auto">
        <main className="max-w-3xl mx-auto px-4 py-6">
          <PageBackButton to="/app" label="Dashboard" />

          {/* Page header */}
          <PageHeader
            title="Leaderboard"
            context="Where you stand this week and all time."
            action={
              <button
                onClick={() => setShowPointSystem(true)}
                className="btn-secondary shrink-0"
              >
                <Info className="w-4 h-4" />
                How points work
              </button>
            }
            className="mb-6"
          />

          {isPest && (
            <>
              <SeasonBanner />
              <WeekPaceStrip />
            </>
          )}

          {activeVertical === 'Fiber' && (
            <FiberBoardToday />
          )}



          {/* Filter Tabs - pill style */}

          {isPest && (
          <div className="relative mb-4">
            <div
              className="flex gap-2 overflow-x-auto pr-12 scrollbar-hide sm:pr-0"
              onScroll={handleTabScroll}
            >
              {TABS.filter((tab) => !HIDDEN_TABS.has(tab.id)).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const isDisabled = DISABLED_TABS.has(tab.id);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={isDisabled}
                    aria-disabled={isDisabled}
                    onClick={isDisabled ? undefined : () => setActiveTab(tab.id)}
                    className={cn(
                      'flex shrink-0 items-center justify-center gap-1.5 min-h-[44px] px-4 text-[13px] font-semibold rounded-[var(--radius)] sm:flex-1',
                      'border transition-colors duration-150',
                      isDisabled
                        ? 'cursor-not-allowed select-none bg-card border-border/40 text-muted-foreground opacity-50'
                        : isActive
                          ? 'bg-primary/10 border-primary/40 text-foreground'
                          : 'bg-card border-border/40 text-muted-foreground hover:text-foreground hover:border-border/70'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {showTabScrollCue && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-background via-background/80 to-transparent sm:hidden">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border/60 bg-background shadow-sm">
                  <ChevronRight className="h-4 w-4 text-foreground" />
                </span>
              </div>
            )}
          </div>
          )}

          {/* Scope pill - ranks everyone or just your team */}
          {isPest && (activeTab === 'weekly' || activeTab === 'overall') && (
            <div className="mb-4 inline-flex rounded-[var(--radius)] border border-border/40 bg-card p-1">
              {([['team', 'My team'], ['summit', 'Trinity']] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setScope(id)}
                  className={cn(
                    'min-h-11 rounded-[calc(var(--radius)-4px)] px-4 text-[13px] font-semibold transition-colors',
                    scope === id ? 'bg-primary/10 text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}


          {/* Inclusion Banner - only for managers */}
          {isPest && isManager && (
            <div className="flex items-center justify-center gap-2 mb-4 py-2 px-4 rounded-lg bg-muted/30 border border-border/20">
              {meta.icon}
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{meta.subtitle}</span>
            </div>
          )}

          {/* Content */}
          <div className="glass-card overflow-hidden">
            {!isPest && active && (
              <WorkspaceLeaderboard vertical={active.vertical} unit={active.unit || 'installs'} />
            )}
            {isPest && activeTab === 'overall' && <TrainingLeaderboard mode="overall" scope={scope} />}
            {isPest && activeTab === 'weekly' && <TrainingLeaderboard mode="weekly" scope={scope} />}

            {isPest && activeTab === 'sales' && <SelfReportedWeek />}
            {isPest && activeTab === 'streak' && <StreakLeaderboard />}
            {isPest && activeTab === 'recruiting' && <RecruitingLeaderboard />}

          </div>

          {isPest && (
            <div className="mt-6 space-y-4">
              <TeamBattles />
            </div>
          )}

        </main>
      </div>

      <PointSystemModal open={showPointSystem} onOpenChange={setShowPointSystem} />
    </AppLayout>
  );
}
