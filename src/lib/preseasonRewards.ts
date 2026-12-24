/**
 * Pre-season rewards: every number here comes from the person's real progress.
 * No cash amounts and no made-up prizes; a tier is reached by overall milestone progress.
 */
export type RewardTrack = 'training' | 'streak' | 'recruiting';

export interface Milestone {
  key: string;
  track: RewardTrack;
  name: string;
  detail: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export interface PreseasonTier {
  key: string;
  name: string;
  tagline: string;
  /** Overall progress, in percent, at which the tier is reached. */
  at: number;
}

export const PRESEASON_TIERS: PreseasonTier[] = [
  { key: 'bronze', name: 'Bronze', tagline: 'Starter', at: 25 },
  { key: 'silver', name: 'Silver', tagline: 'Locked In', at: 50 },
  { key: 'gold', name: 'Gold', tagline: 'Summer Ready', at: 75 },
  { key: 'summit-elite', name: 'Summit Elite', tagline: 'Top Producer', at: 100 },
];

export const STREAK_TARGETS = [3, 7, 14, 30];
export const SIGN_TARGETS = [
  { key: 'first_sign', target: 1, name: 'First sign' },
  { key: 'signs_10', target: 10, name: '10 signs' },
  { key: 'signs_25', target: 25, name: '25 signs' },
];
/** Training badges already awarded by the app at 25, 50, 75 and 100 percent of Learn. */
export const TRAINING_BADGE_KEYS = ['bronze', 'silver', 'gold', 'summit'];

export interface RewardInputs {
  pitchPassed: number;
  pitchTotal: number;
  manualDone: number;
  manualTotal: number;
  /** Keys of the training badges this person holds. */
  trainingBadges: ReadonlyArray<string>;
  /** The longest run of days in a row, current run included. */
  bestStreak: number;
  /** Recruits this person signed. */
  signs: number;
  /** Keys of the milestone badges this person holds. */
  earnedBadges: ReadonlyArray<string>;
}

const TRACK_LABEL: Record<RewardTrack, string> = {
  training: 'Training & Pitch Mastery',
  streak: 'Daily Streak Milestones',
  recruiting: 'Recruiting & Team Momentum',
};
export const REWARD_TRACKS: { key: RewardTrack; label: string }[] = (Object.keys(TRACK_LABEL) as RewardTrack[]).map((key) => ({ key, label: TRACK_LABEL[key] }));

function milestone(key: string, track: RewardTrack, name: string, detail: string, current: number, target: number, earned = false): Milestone {
  const unlocked = earned || (target > 0 && current >= target);
  // A badge the app already granted is the record: the count never reads below it.
  const shown = unlocked ? Math.max(current, target) : Math.max(0, current);
  return { key, track, name, detail, current: Math.min(shown, target), target, unlocked };
}

export function buildMilestones(input: RewardInputs): Milestone[] {
  const badges = new Set(input.earnedBadges);
  const trainingHeld = TRAINING_BADGE_KEYS.filter((key) => input.trainingBadges.includes(key)).length;
  const list: Milestone[] = [
    milestone('pitch', 'training', 'Learn Your Pitch', 'Pass every section video check', input.pitchPassed, input.pitchTotal),
    milestone('manual', 'training', 'Sales Manual', 'Finish every lesson', input.manualDone, input.manualTotal),
    milestone('training_badges', 'training', 'Training badges', 'Bronze, Silver, Gold and Trinity', trainingHeld, TRAINING_BADGE_KEYS.length),
    ...STREAK_TARGETS.map((days) =>
      milestone(`streak_${days}`, 'streak', `${days}-day streak`, `Open the app ${days} days in a row`, input.bestStreak, days, badges.has(`streak_${days}`)),
    ),
    ...SIGN_TARGETS.map((sign) =>
      milestone(sign.key, 'recruiting', sign.name, sign.target === 1 ? 'Sign your first recruit' : `Sign ${sign.target} recruits`, input.signs, sign.target, badges.has(sign.key)),
    ),
  ];
  // A track with nothing to count yet (no lessons published) is left out rather than shown as 0 of 0.
  return list.filter((item) => item.target > 0);
}

export interface TierProgress {
  percent: number;
  unlocked: number;
  total: number;
  /** The highest tier reached, or null before Bronze. */
  tier: PreseasonTier | null;
  next: PreseasonTier | null;
}

export function tierProgress(milestones: Milestone[]): TierProgress {
  const total = milestones.length;
  const sum = milestones.reduce((acc, item) => acc + (item.unlocked ? 1 : item.current / item.target), 0);
  const percent = total > 0 ? Math.floor((sum / total) * 100) : 0;
  const reached = PRESEASON_TIERS.filter((tier) => percent >= tier.at);
  return {
    percent,
    unlocked: milestones.filter((item) => item.unlocked).length,
    total,
    tier: reached[reached.length - 1] ?? null,
    next: PRESEASON_TIERS.find((tier) => percent < tier.at) ?? null,
  };
}
