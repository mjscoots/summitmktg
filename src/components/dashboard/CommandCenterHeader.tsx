import { loadCurrentLeaderboard } from '@/lib/leaderboardRank';
import { Clock, Zap, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useMyPoints } from '@/hooks/useMyPoints';

export function CommandCenterHeader() {
  const { profile, role, user } = useAuth();
  const { data: pointsData } = useMyPoints();
  const [leaderboardRank, setLeaderboardRank] = useState<number | null>(null);
  const firstName = profile?.full_name?.split(' ')[0] || 'there';
  const isOwner = role === 'owner';

  useEffect(() => {
    if (!user) return;
    const fetchRank = async () => {
      try {
        const data = await loadCurrentLeaderboard();
        if (data) {
          const myEntry = data.find((entry: any) => entry.user_id === user.id);
          if (myEntry && Number(myEntry.total_points) > 0) setLeaderboardRank(Number(myEntry.rank));
        }
      } catch {
        // Ranking is optional on the manager header.
      }
    };
    void fetchRank();
  }, [user]);

  const hoursToday = pointsData ? pointsData.timeTodayMinutes / 60 : 0;
  const dailyPts = pointsData
    ? pointsData.capsToday.hours.earned + pointsData.capsToday.chat.earned + pointsData.capsToday.lesson.earned + pointsData.capsToday.video.earned + pointsData.capsToday.manual.earned
    : 0;

  return (
    <div className="mb-5">
      <div className="glass-card workspace-texture relative mb-4 overflow-hidden rounded-2xl p-5">
        <div className="relative z-10 flex items-start justify-between">
          <div>
            <h1 className="text-xl font-black leading-tight tracking-tight text-foreground">
              Welcome back, <span className="text-primary">{firstName}</span>
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isOwner ? 'Owner view - all teams.' : 'Manager view - your team.'}
            </p>
          </div>
        </div>

        {pointsData && (
          <div className="relative z-10 mt-4 grid grid-cols-3 gap-2.5">
            {[
              { icon: Zap, value: `${dailyPts}`, label: 'PTS TODAY', color: 'text-primary' },
              { icon: Clock, value: `${hoursToday.toFixed(1)}h`, label: 'ACTIVITY', color: 'text-primary' },
              { icon: Trophy, value: leaderboardRank ? `#${leaderboardRank}` : '-', label: 'RANK', color: 'text-primary' },
            ].map(({ icon: Icon, value, label, color }) => (
              <div key={label} className="rounded-xl border border-border/40 bg-[hsl(var(--surface))] p-2.5 text-center transition-transform duration-250 hover:-translate-y-0.5">
                <Icon className={cn('mx-auto mb-1 h-3.5 w-3.5', color)} />
                <p className="animate-count-up text-lg font-bold leading-tight tabular-nums text-foreground">{value}</p>
                <p className="mt-0.5 text-[7px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
