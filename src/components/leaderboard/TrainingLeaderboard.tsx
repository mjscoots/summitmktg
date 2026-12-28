import { EmptyState } from '@/components/shared/EmptyState';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { LoadingList } from '@/components/shared/LoadingList';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Trophy, Medal, Award, GraduationCap, Flame, Clock, BookOpen, Target, Crown, Star, Zap, Activity, Video, FileText, Users, MessageSquare } from 'lucide-react';
import { NextRankPush } from '@/components/leaderboard/NextRankPush';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { CountUp } from '@/components/shared/CountUp';
import { StreakChip } from '@/components/shared/StreakChip';
import { Progress } from '@/components/ui/progress';
import { MemberProfileModal } from '@/components/team/MemberProfileModal';
import { TeamMember } from '@/lib/hierarchyUtils';
import { RankMark } from '@/components/badges/RankInsignia';
import { useRankLabels } from '@/hooks/useRankLabels';
import { pointsStarted, rankBoard } from '@/lib/pointsSeason';
import { roleDisplay } from '@/lib/unifiedRole';
import { TeamCrestBadge } from '@/components/shared/TeamCrestBadge';
import { getTeamTheme } from '@/lib/teamThemes';


const POINTS = {
  HOUR_LOGGED: 120,
  LESSON_FIRST_3: 60,
  LESSON_NEXT_3: 30,
  LESSON_BEYOND: 10,
  VIDEO_WATCHED: 40,
  STREAK_DAY: 25,
  DAILY_LOGIN: 75,
  CHAT_MESSAGE: 15,
  MANUAL_CHAPTER: 50,
  ONE_ON_ONE: 50,
};

interface TrainingLeaderboardProps {
  mode?: 'overall' | 'weekly';
  /** 'summit' ranks everyone; 'team' ranks the signed-in person's team only. */
  scope?: 'summit' | 'team';
}

interface LeaderboardEntry {
  user_id: string;
  full_name: string;
  nickname: string | null;
  avatar_url: string | null;
  totalPoints: number;
  lessonsCompleted: number;
  totalLessons: number;
  streakDays: number;
  hoursThisWeek: number;
  avgQuizScore: number;
  progressPct: number;
  isActiveToday: boolean;
  timeThisWeekMinutes: number;
  teamName: string | null;
  role: string;
  breakdown: {
    hoursPoints: number;
    thresholdBonus: number;
    loginPoints: number;
    streakPoints: number;
    chatPoints: number;
    lessonsPoints: number;
    videoPoints: number;
    manualPoints: number;
    reactionPoints: number;
    oneOnOnePoints: number;
    legacyPoints?: number;
  };
  weeklyBadge: string | null;
}

/** Role badge on every row; Rookie is the highlighted one. */
function RoleBadge({ role }: { role: string }) {
  const rookie = role === 'rookie';
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none',
        rookie ? 'bg-primary/15 text-primary' : 'bg-muted/30 text-muted-foreground',
      )}
    >
      {rookie ? 'Rookie' : role === 'manager' ? 'Manager' : role === 'recruiter' ? 'Recruiter' : roleDisplay(role)}
    </span>
  );
}

/** Podium tones: gold, silver, bronze. */
const MEDALS: Record<number, { color: string; place: string }> = {
  1: { color: '#F59E0B', place: '1st' },
  2: { color: '#CBD5E1', place: '2nd' },
  3: { color: '#D97706', place: '3rd' },
};

function displayName(entry: LeaderboardEntry) {
  return entry.nickname || entry.full_name.split(' ')[0];
}

const WEEKLY_BADGES: { id: string; icon: typeof Star; label: string; color: string; check: (e: LeaderboardEntry, rank: number) => boolean }[] = [
  { id: 'champion', icon: Crown, label: 'Weekly Champion', color: 'text-primary', check: (_, rank) => rank === 1 },
  { id: 'grinder', icon: Clock, label: 'Grinder (5h+)', color: 'text-primary', check: (e) => e.hoursThisWeek >= 5 },
  { id: 'consistent', icon: Flame, label: 'Consistent (7d+)', color: 'text-primary', check: (e) => e.streakDays >= 7 },
  { id: 'social', icon: MessageSquare, label: 'Social', color: 'text-primary', check: (e) => (e.breakdown.chatPoints || 0) >= 200 },
];

export function TrainingLeaderboard({ mode = 'overall', scope = 'summit' }: TrainingLeaderboardProps) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<LeaderboardEntry | null>(null);
  const [animateIn, setAnimateIn] = useState(false);
  const rankLabels = useRankLabels(entries.map((e) => e.user_id));


  useEffect(() => {
    const fetchLeaderboard = async (isRefresh = false) => {
      if (!isRefresh) {
        setIsLoading(true);
        setAnimateIn(false);
      }
      try {
        let leaderboard: LeaderboardEntry[] = [];

        if (mode === 'overall') {
          const { data, error } = await (supabase as any).rpc('get_all_time_leaderboard', { _limit: 200 });
          if (error) {
            console.error('All-time leaderboard RPC error:', error);
            if (!isRefresh) setEntries([]);
            setIsLoading(false);
            return;
          }
          if ((!data || data.length === 0) && !isRefresh) {
            console.warn('[Leaderboard] All-time RPC returned empty data - possible BigInt/type issue or no activity recorded');
          }

          leaderboard = (await keepVisibleMembers(data as any[])).map((row: any) => ({
            user_id: row.user_id,
            full_name: row.full_name,
            nickname: row.nickname || null,
            avatar_url: row.avatar_url,
            totalPoints: Number(row.total_points) || 0,
            lessonsCompleted: Number(row.lessons_completed) || 0,
            totalLessons: 1,
            streakDays: row.current_streak || 0,
            hoursThisWeek: Math.round((row.total_time_minutes || 0) / 60 * 10) / 10,
            avgQuizScore: 0,
            progressPct: 0,
            isActiveToday: false,
            timeThisWeekMinutes: row.total_time_minutes || 0,
            teamName: row.team_name || null,
            role: row.role || 'rookie',
            breakdown: {
              hoursPoints: row.new_hours_points || 0,
              thresholdBonus: row.threshold_bonus || 0,
              loginPoints: row.login_points || 0,
              streakPoints: row.streak_points || 0,
              chatPoints: row.chat_points || 0,
              lessonsPoints: row.lesson_points || 0,
              videoPoints: row.video_points || 0,
              manualPoints: row.manual_points || 0,
              reactionPoints: row.reaction_points || 0,
              oneOnOnePoints: row.one_on_one_points || 0,
              legacyPoints: row.legacy_points || 0,
            },
            weeklyBadge: null,
          }));
        } else {
          const { data, error } = await (supabase as any).rpc('get_current_leaderboard');
          if (error) {
            console.error('Weekly leaderboard RPC error:', error);
            if (!isRefresh) setEntries([]);
            setIsLoading(false);
            return;
          }

          // Every active member is on the board, including people at 0.
          leaderboard = (await keepVisibleMembers(data as any[]))
            .map((row: any) => ({
              user_id: row.user_id,
              full_name: row.full_name,
              nickname: row.nickname || null,
              avatar_url: row.avatar_url,
              totalPoints: row.total_points || 0,
              lessonsCompleted: Number(row.lessons_completed) || 0,
              totalLessons: 1,
              streakDays: row.current_streak || 0,
              hoursThisWeek: Math.round((row.time_this_week_minutes || 0) / 60 * 10) / 10,
              avgQuizScore: 0,
              progressPct: 0,
              isActiveToday: false,
              timeThisWeekMinutes: row.time_this_week_minutes || 0,
              teamName: row.team_name || null,
              role: row.role || 'rookie',
              breakdown: {
                hoursPoints: row.hours_points || 0,
                thresholdBonus: row.threshold_bonus || 0,
                loginPoints: row.login_points || 0,
                streakPoints: row.streak_points || 0,
                chatPoints: row.chat_points || 0,
                lessonsPoints: row.lesson_points || 0,
                videoPoints: row.video_points || 0,
                manualPoints: row.manual_points || 0,
                reactionPoints: row.reaction_points || 0,
                oneOnOnePoints: row.one_on_one_points || 0,
              },
              weeklyBadge: null,
            }));

          leaderboard.forEach((entry, index) => {
            if (entry.totalPoints <= 0) return;
            for (const badge of WEEKLY_BADGES) {
              if (badge.check(entry, index + 1)) {
                entry.weeklyBadge = badge.id;
                break;
              }
            }
          });
        }

        setEntries(leaderboard);
        if (!isRefresh) setTimeout(() => setAnimateIn(true), 100);
      } catch (err) {
        console.error('Error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchLeaderboard(false);
    const interval = setInterval(() => fetchLeaderboard(true), 30000);
    return () => clearInterval(interval);
  }, [mode]);

  const getBadgeInfo = (badgeId: string | null) => {
    if (!badgeId) return null;
    return WEEKLY_BADGES.find(b => b.id === badgeId) || null;
  };

  if (isLoading) {
    return <LoadingList rows={6} />;
  }

  const isWeekly = mode === 'weekly';
  const myTeam = entries.find((e) => e.user_id === user?.id)?.teamName || null;
  const scoped = scope === 'team' && myTeam ? entries.filter((e) => e.teamName === myTeam) : entries;

  // Everyone stays listed, even at 0. Equal points share a rank; no ranks until someone scores.
  const { ranked, anyPoints, showPodium: hasPodium } = rankBoard(scoped);
  const started = pointsStarted();

  const leaderPoints = ranked[0]?.entry.totalPoints || 1;
  const top3 = hasPodium ? ranked.slice(0, 3) : [];
  const rest = hasPodium ? ranked.slice(3) : ranked;
  const mine = ranked.find((r) => r.entry.user_id === user?.id) || null;

  let weeklyNudge = started
    ? 'Get on the board this week. Finish a lesson or video today.'
    : 'Points start Jan 1, 2027. Everyone starts at 0.';
  if (mine && mine.entry.totalPoints > 0) {
    const mineIndex = ranked.findIndex((row) => row.entry.user_id === user?.id);
    // Ties share a rank, so the row directly above can be level with me and
    // name the wrong spot. Walk up to the nearest row with strictly more points.
    let above: { entry: LeaderboardEntry; rank: number | null } | null = null;
    for (let i = mineIndex - 1; i >= 0; i -= 1) {
      if (ranked[i].entry.totalPoints > mine.entry.totalPoints) {
        above = ranked[i];
        break;
      }
    }
    if (!above) {
      weeklyNudge = "You're #1 this week. Hold the spot.";
    } else {
      const gap = above.entry.totalPoints - mine.entry.totalPoints + 1;
      weeklyNudge = `${gap} more pts this week moves you to #${above.rank}`;
    }
  }

  const weeklyBoardNudge = isWeekly ? (
    <div className="mx-3 mt-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5">
      <p className="text-[10px] text-muted-foreground">This week. Resets Monday 12:00 AM AZ.</p>
      <p className="mt-1 text-xs font-semibold text-primary">{weeklyNudge}</p>
    </div>
  ) : null;

  if (entries.length === 0) {
    return (
      <div className="relative">
        {weeklyBoardNudge}
        <EmptyState
          icon={GraduationCap}
          title="Nobody on the board yet"
          description="Every active member shows here, even at 0."
        />
      </div>
    );
  }

  if (scoped.length === 0) {
    return (
      <div className="relative">
        {weeklyBoardNudge}
        <EmptyState
          icon={Users}
          title="Nothing from your team yet"
          description="Your team appears here once someone logs points."
        />
      </div>
    );
  }

  // Left to right: 2nd, 1st raised in the middle, 3rd.
  const PODIUM = [
    { slot: 1, pedestal: 'h-9' },
    { slot: 0, pedestal: 'h-14' },
    { slot: 2, pedestal: 'h-6' },
  ];

  return (
    <div className="relative">
      {weeklyBoardNudge}

      {/* Podium */}
      {hasPodium && (
        <div className="relative overflow-hidden px-3 pt-6 pb-4">
          <div className="absolute left-1/2 top-0 h-28 w-56 -translate-x-1/2 rounded-full bg-primary/10 blur-[60px]" />
          <div className="relative grid grid-cols-3 items-end gap-2">
            {PODIUM.map(({ slot, pedestal }) => {
              const row = top3[slot];
              if (!row) return <div key={slot} />;
              const first = row.rank === 1;
              const medal = MEDALS[row.rank ?? 0] ?? null;
              const tone = medal?.color ?? '#64748B';
              return (
                <div
                  key={row.entry.user_id}
                  className={cn('flex min-w-0 flex-col transition-[opacity,transform] duration-500', animateIn ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3')}
                  style={{ transitionDelay: `${slot * 80}ms` }}
                >
                  <button
                    onClick={() => setSelectedEntry(row.entry)}
                    className="flex w-full min-w-0 flex-col items-center gap-1 rounded-t-[var(--radius)] border border-b-0 px-1.5 pb-3 pt-3 text-center"
                    style={{ borderColor: `${tone}99`, background: `linear-gradient(180deg, ${tone}33 0%, ${tone}0D 36%, transparent 72%), hsl(var(--card))` }}
                  >
                    {first && <Crown className="h-5 w-5" style={{ color: tone }} aria-hidden="true" />}
                    <span className="inline-flex rounded-full" style={{ boxShadow: `0 0 0 2px ${tone}, 0 0 16px ${tone}59` }}>
                      <UserAvatar
                        avatarUrl={row.entry.avatar_url}
                        fullName={row.entry.full_name}
                        size="lg"
                        className={cn('text-sm sm:text-base', first ? '!h-14 !w-14 sm:!h-16 sm:!w-16' : '!h-12 !w-12 sm:!h-14 sm:!w-14')}
                      />
                    </span>
                    <span className="relative z-10 -mt-3 rounded-full px-2 py-0.5 text-[10px] font-extrabold leading-none text-[#0A0A0A]" style={{ backgroundColor: tone }}>
                      #{row.rank}
                    </span>
                    <span className="flex w-full items-center justify-center gap-1">
                      <span className="min-w-0 truncate text-[12px] font-semibold text-foreground">
                        {displayName(row.entry)}
                      </span>
                      <RankMark rankName={rankLabels[row.entry.user_id]} />
                    </span>
                    <RoleBadge role={row.entry.role} />
                    <TeamCrestBadge theme={getTeamTheme({ name: row.entry.teamName })} size="xs" />

                    <CountUp
                      value={row.entry.totalPoints}
                      className={cn(
                        'block w-full truncate font-display font-extrabold leading-none',
                        first ? 'celebrate-text text-[20px] tracking-tight sm:text-[40px]' : 'text-[17px] tracking-tight text-foreground sm:text-[26px]',
                        !first && medal && `medal-${row.rank}-text`,
                      )}
                    />
                    <span className="text-[10px] font-semibold text-muted-foreground">pts</span>

                    {isWeekly && <StreakChip days={row.entry.streakDays} className="mt-0.5" />}
                  </button>
                  <div
                    aria-hidden="true"
                    className={cn('flex items-center justify-center rounded-b-[var(--radius)] border border-t-0 text-[11px] font-extrabold uppercase tracking-wider', pedestal)}
                    style={{ borderColor: `${tone}99`, background: `linear-gradient(180deg, ${tone}40, ${tone}12)`, color: tone }}
                  >
                    {medal?.place}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ranks 4 and down */}
      <div className="space-y-1.5 px-3 pb-4">
        {rest.map(({ entry, rank }, index) => {
          const isCurrentUser = entry.user_id === user?.id;
          const pct = Math.max(4, Math.round((entry.totalPoints / leaderPoints) * 100));
          const rankMedal = rank !== null && rank <= 3 ? `medal-${rank}-text` : 'text-muted-foreground';
          const badge = getBadgeInfo(entry.weeklyBadge);
          return (
            <button
              key={entry.user_id}
              onClick={() => setSelectedEntry(entry)}
              className={cn(
                'card-ice block w-full px-3 py-2.5 text-left transition-colors',
                isCurrentUser && 'bg-accent/[0.08]'
              )}
            >
              <div className="flex items-center gap-3">
                <span className={cn('w-8 shrink-0 text-center font-display text-[14px] font-extrabold tabular-nums', rankMedal)}>
                  {rank === null ? '-' : `#${rank}`}
                </span>
                <UserAvatar
                  avatarUrl={entry.avatar_url}
                  fullName={entry.full_name}
                  size="md"
                  className="!h-9 !w-9"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className={cn('truncate text-[14px] font-semibold', isCurrentUser ? 'text-accent' : 'text-foreground')}>
                      {displayName(entry)}
                      {isCurrentUser && <span className="ml-1 text-[11px] font-normal text-muted-foreground">You</span>}
                    </span>
                    <RoleBadge role={entry.role} />
                    <RankMark rankName={rankLabels[entry.user_id]} />
                    {badge && <badge.icon className={cn('h-3.5 w-3.5 shrink-0', badge.color)} />}
                  </span>

                  <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
                    <TeamCrestBadge theme={getTeamTheme({ name: entry.teamName })} size="xs" />
                    {isWeekly && <StreakChip days={entry.streakDays} className="shrink-0" />}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-display text-[16px] font-extrabold tabular-nums text-foreground">
                    {entry.totalPoints.toLocaleString()} <span className="text-[11px] font-semibold text-muted-foreground">pts</span>
                  </span>
                  {!anyPoints && !started && (
                    <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary">
                      Starts Jan 1
                    </span>
                  )}
                </span>
              </div>
              {anyPoints && entry.totalPoints > 0 && (
                <span className="rank-bar mt-2 block">
                  <span
                    className="rank-bar-fill"
                    style={{ width: animateIn ? `${pct}%` : '0%', transitionDelay: `${Math.min(index, 8) * 40}ms` }}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Sticky own row */}
      {mine && mine.rank !== null && mine.rank > 3 && (
        <div className="sticky bottom-0 z-10 border-t border-primary/30 bg-card/95 px-3 py-2 backdrop-blur">
          <p className="text-[13px] font-semibold text-primary">
            You · #{mine.rank} · {mine.entry.totalPoints.toLocaleString()}
          </p>
        </div>
      )}

      {/* Player Card Modal */}
      <MemberProfileModal
        member={selectedEntry ? {
          id: selectedEntry.user_id,
          user_id: selectedEntry.user_id,
          full_name: selectedEntry.full_name,
          email: '',
          phone: null,
          status: 'active',
          experience: null,
          direct_manager: null,
          avatar_url: selectedEntry.avatar_url,
          time_this_week_minutes: selectedEntry.timeThisWeekMinutes,
        } as TeamMember : null}
        open={!!selectedEntry}
        onClose={() => setSelectedEntry(null)}
        roster={[]}
      />
    </div>
  );
}
