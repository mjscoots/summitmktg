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
