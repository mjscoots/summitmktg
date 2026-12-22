import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Mountain, Shield, Star, Trophy, type LucideIcon } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { badgeIcon } from '@/components/badges/BadgeChip';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FLAGSHIP_ROOKIE_REWARD, SWAG_REWARDS } from '@/config/swagRewards';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

const STREAK_KEYS = ['streak_7', 'streak_30'];
const RECRUITING_KEYS = ['first_sign', 'signs_10', 'signs_25'];
const BADGE_KEYS = [...STREAK_KEYS, ...RECRUITING_KEYS];

const TRAINING_ACHIEVEMENTS = [
  { key: 'bronze', name: 'Bronze', description: 'Reach 25% training completion.', icon: Shield },
  { key: 'silver', name: 'Silver', description: 'Reach 50% training completion.', icon: Award },
  { key: 'gold', name: 'Gold', description: 'Reach 75% training completion.', icon: Star },
  {
    key: 'summit',
    name: 'Trinity',
    description: "You finished every lesson in Learn.",
    icon: Mountain,
  },
] satisfies { key: string; name: string; description: string; icon: LucideIcon }[];

interface TrainingRow {
  badge_type: string;
  awarded_at: string;
}

interface DefinitionRow {
  key: string;
  name: string;
  description: string | null;
  icon: string;
  sort_order: number;
}

interface EarnedBadgeRow {
  badge_key: string;
  granted_at: string;
}

interface Achievement {
  key: string;
  name: string;
  description: string;
  icon: LucideIcon;
  earnedAt: string | null;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

function earnedLabel(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Earned' : `Earned ${dateFormatter.format(date)}`;
}

function AchievementCard({ achievement }: { achievement: Achievement }) {
  const Icon = achievement.icon;
  const earned = achievement.earnedAt !== null;
  const reward = SWAG_REWARDS[achievement.key];

  return (
    <article className={cn(
      'rounded-xl border border-border bg-card p-4',
      !earned && 'opacity-60',
      earned && 'border-primary/30',
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className={cn(
          'flex h-10 w-10 items-center justify-center rounded-lg',
          earned ? 'bg-primary/15 text-primary' : 'bg-muted/30 text-muted-foreground',
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <span className={cn(
          'rounded-full border px-2.5 py-1 text-[11px] font-semibold',
          earned ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border text-muted-foreground',
        )}>
          {earned ? earnedLabel(achievement.earnedAt) : 'Locked'}
        </span>
      </div>
      <h2 className="mt-4 text-base font-semibold text-foreground">{achievement.name}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{achievement.description}</p>
      {reward && !reward.placeholder && reward.reward !== 'Coming soon' && (
        <p className="mt-4 text-xs font-medium text-foreground">Reward: {reward.reward}</p>
      )}
    </article>
  );
}

function AchievementGrid({ achievements, loading, error }: {
  achievements: Achievement[];
  loading: boolean;
  error: boolean;
}) {
  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} className="h-56 w-full" />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
        Could not load achievements.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {achievements.map((achievement) => <AchievementCard key={achievement.key} achievement={achievement} />)}
    </div>
  );
}

export default function RewardsPage() {
  const { user } = useAuth();
  const [trainingRows, setTrainingRows] = useState<TrainingRow[]>([]);
  const [definitions, setDefinitions] = useState<DefinitionRow[]>([]);
  const [earnedBadges, setEarnedBadges] = useState<EarnedBadgeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(false);
      const [trainingResult, definitionResult, badgeResult] = await Promise.all([
        supabase
          .from('user_training_achievements')
          .select('badge_type, awarded_at')
          .eq('user_id', user.id),
        supabase
          .from('badge_definitions')
          .select('key, name, description, icon, sort_order')
          .in('key', BADGE_KEYS)
          .eq('active', true)
          .order('sort_order'),
        supabase.rpc('get_badges_for_users', { _user_ids: [user.id] }),
      ]);
      if (!active) return;

      if (trainingResult.error || definitionResult.error || badgeResult.error) {
        setError(true);
        setLoading(false);
        return;
      }

      setTrainingRows((trainingResult.data || []) as TrainingRow[]);
      setDefinitions((definitionResult.data || []) as DefinitionRow[]);
      setEarnedBadges((badgeResult.data || []) as EarnedBadgeRow[]);
      setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [user]);

  const trainingEarned = new Map(trainingRows.map((row) => [row.badge_type, row.awarded_at]));
  const definitionMap = new Map(definitions.map((definition) => [definition.key, definition]));
  const badgeEarned = new Map(earnedBadges.map((badge) => [badge.badge_key, badge.granted_at]));

  const badgesFor = (keys: string[]): Achievement[] => keys.map((key) => {
    const definition = definitionMap.get(key);
    return {
      key,
      name: definition?.name || key,
      description: definition?.description || 'Description unavailable.',
      icon: badgeIcon(definition?.icon || 'award'),
      earnedAt: badgeEarned.get(key) || null,
    };
  });

  const trainingAchievements: Achievement[] = [
    ...TRAINING_ACHIEVEMENTS.map((achievement) => ({
      ...achievement,
      earnedAt: trainingEarned.get(achievement.key) || null,
    })),
    ...badgesFor(STREAK_KEYS),
  ];
  const recruitingAchievements = badgesFor(RECRUITING_KEYS);

  return (
    <AppLayout>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <PageHeader title="Rewards" />

        <section
          aria-label="Day 1 rookie prize"
          className="mt-5 rounded-2xl border border-primary/40 bg-card p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15">
                <Trophy className="h-6 w-6 text-primary" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="inline-flex rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
                  {FLAGSHIP_ROOKIE_REWARD.headline}
                </p>
                <h2 className="mt-2 text-xl font-bold leading-tight text-foreground sm:text-2xl">
                  Rookie with the most points on Day 1 wins a Segway
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">Points start January 1, 2027 (AZ time)</p>
              </div>
            </div>
            <Link to="/app/leaderboard" className="btn-primary shrink-0 justify-center">
              See the leaderboard
            </Link>
          </div>
        </section>

        <Tabs defaultValue="training" className="mt-5">
          <TabsList className="grid h-auto w-full grid-cols-3">
            <TabsTrigger value="training" className="min-h-11 px-2 text-xs">Training</TabsTrigger>
            <TabsTrigger value="sales" className="min-h-11 px-2 text-xs">Sales</TabsTrigger>
            <TabsTrigger value="recruiting" className="min-h-11 px-2 text-xs">Recruiting</TabsTrigger>
          </TabsList>

          <TabsContent value="training" className="mt-4">
            <AchievementGrid achievements={trainingAchievements} loading={loading} error={error} />
          </TabsContent>
          <TabsContent value="sales" className="mt-4">
            <EmptyState title="Sales achievements turn on once sales tracking feeds this page." />
          </TabsContent>
          <TabsContent value="recruiting" className="mt-4">
            <AchievementGrid achievements={recruitingAchievements} loading={loading} error={error} />
          </TabsContent>
        </Tabs>
      </main>
    </AppLayout>
  );
}
