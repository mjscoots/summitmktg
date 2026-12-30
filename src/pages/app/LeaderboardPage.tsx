import { useState } from 'react';
import { Calendar, Info, Trophy } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { TrainingLeaderboard } from '@/components/leaderboard/TrainingLeaderboard';
import { WorkspaceLeaderboard } from '@/components/leaderboard/WorkspaceLeaderboard';
import { PointsStartBanner } from '@/components/leaderboard/PointsStartBanner';
import { Day1SegwayBanner } from '@/components/leaderboard/Day1SegwayBanner';
import { FiberBoardToday } from '@/components/fiber/FiberBoardToday';
import { PointSystemModal } from '@/components/points/PointSystemModal';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { cn } from '@/lib/utils';
import { RewardsContent } from '@/pages/app/RewardsPage';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

type LeaderboardTab = 'weekly' | 'overall';

/**
 * Mathew, Dec 22: the points board is two tabs only. Sales this week, Streaks, Recruiting,
 * Hall of Fame, the team scope, the season banner, the pace strip and team battles are no
 * longer shown here; their components stay in the code.
 */
const TABS: { id: LeaderboardTab; label: string; icon: typeof Trophy }[] = [
  { id: 'weekly', label: 'This Week', icon: Calendar },
  { id: 'overall', label: 'Season', icon: Trophy },
];

export default function LeaderboardPage() {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('weekly');
  const { active, activeVertical } = useWorkspace();
  const isPest = activeVertical === 'Pest';
  const [showPointSystem, setShowPointSystem] = useState(false);
  const location = useLocation();
  // Old /app/rewards links land on the Rewards section of this page.
  useEffect(() => {
    if (location.hash !== '#rewards') return;
    const t = window.setTimeout(() => document.getElementById('rewards')?.scrollIntoView({ block: 'start' }), 300);
    return () => window.clearTimeout(t);
  }, [location.hash]);

  return (
    <AppLayout>
      <div className="phone-bar-clear h-full overflow-y-auto">
        <main className="max-w-3xl mx-auto px-4 py-6">
          <PageBackButton to="/app" label="Dashboard" />

          <PageHeader
            title="Leaderboard"
            context="Where you stand this week and this season."
            action={
              <button onClick={() => setShowPointSystem(true)} className="btn-secondary shrink-0">
                <Info className="w-4 h-4" />
                How points work
              </button>
            }
            className="mb-6"
          />

          <PointsStartBanner />
          <Day1SegwayBanner />

          {activeVertical === 'Fiber' && <FiberBoardToday />}

          {isPest && (
            <div
              role="tablist"
              aria-label="Leaderboard period"
              className="mb-4 grid grid-cols-2 gap-1 rounded-[var(--radius)] border border-border/40 bg-card p-1"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'flex min-h-[44px] items-center justify-center gap-1.5 rounded-[calc(var(--radius)-4px)] px-3 text-[13px] font-semibold transition-colors duration-150',
                      isActive ? 'bg-primary/15 text-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="glass-card overflow-hidden">
            {!isPest && active && (
              <WorkspaceLeaderboard vertical={active.vertical} unit={active.unit || 'installs'} />
            )}
            {isPest && <TrainingLeaderboard key={activeTab} mode={activeTab} />}
          </div>
        </main>
      </div>

      <div className="mx-auto max-w-3xl px-4 pb-6">
        <RewardsContent embedded />
      </div>

      <PointSystemModal open={showPointSystem} onOpenChange={setShowPointSystem} />
    </AppLayout>
  );
}
