export interface SwagReward {
  reward: string;
  placeholder: boolean;
}

// Placeholders. Mathew sets the real swag here. No items, prices or point costs are real yet.
export const SWAG_REWARDS: Record<string, SwagReward> = {
  bronze: { reward: 'Coming soon', placeholder: true },
  silver: { reward: 'Coming soon', placeholder: true },
  gold: { reward: 'Coming soon', placeholder: true },
  summit: { reward: 'Coming soon', placeholder: true },
  streak_7: { reward: 'Coming soon', placeholder: true },
  streak_30: { reward: 'Coming soon', placeholder: true },
  first_sign: { reward: 'Coming soon', placeholder: true },
  signs_10: { reward: 'Coming soon', placeholder: true },
  signs_25: { reward: 'Coming soon', placeholder: true },
};

/** Official points start at midnight on this date, Arizona time (America/Phoenix, UTC-7 all year). */
export const POINTS_START_DATE_AZ = '2027-01-01';
export const POINTS_START_ISO = '2027-01-01T00:00:00-07:00';

/** Mathew, Dec 22: the rookie with the most points on Day 1 wins a Segway. */
export const FLAGSHIP_ROOKIE_REWARD = {
  title: 'Segway',
  headline: 'Day 1 Rookie Prize: Segway',
  description: 'Rookie with the most points on Day 1 wins a Segway.',
  startsLabel: 'Points start Jan 1, 2027',
} as const;
