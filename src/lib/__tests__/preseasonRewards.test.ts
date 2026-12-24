import { describe, expect, it } from 'bun:test';
import { buildMilestones, tierProgress, PRESEASON_TIERS, type RewardInputs } from '@/lib/preseasonRewards';
import { filterByPhoto, inviteFunnel } from '@/lib/inviteFunnel';

const empty: RewardInputs = { pitchPassed: 0, pitchTotal: 5, manualDone: 0, manualTotal: 20, trainingBadges: [], bestStreak: 0, signs: 0, earnedBadges: [] };

describe('pre-season rewards', () => {
  it('has the four tiers in order: Bronze, Silver, Gold, Summit Elite', () => {
    expect(PRESEASON_TIERS.map((tier) => `${tier.name} (${tier.tagline})`)).toEqual([
      'Bronze (Starter)', 'Silver (Locked In)', 'Gold (Summer Ready)', 'Summit Elite (Top Producer)',
    ]);
  });
  it('tracks streak milestones at 3, 7, 14 and 30 days from the real best streak', () => {
    const streaks = buildMilestones({ ...empty, bestStreak: 8 }).filter((item) => item.track === 'streak');
    expect(streaks.map((item) => [item.target, item.current, item.unlocked])).toEqual([[3, 3, true], [7, 7, true], [14, 8, false], [30, 8, false]]);
  });
  it('starts with no tier and nothing unlocked', () => {
    expect(tierProgress(buildMilestones(empty))).toMatchObject({ percent: 0, unlocked: 0, total: 10, tier: null, next: { name: 'Bronze' } });
  });
  it('reaches Summit Elite only when every milestone is unlocked', () => {
    const all: RewardInputs = { pitchPassed: 5, pitchTotal: 5, manualDone: 20, manualTotal: 20, trainingBadges: ['bronze', 'silver', 'gold', 'summit'], bestStreak: 30, signs: 25, earnedBadges: [] };
    expect(tierProgress(buildMilestones(all))).toMatchObject({ percent: 100, unlocked: 10, tier: { name: 'Summit Elite' }, next: null });
    expect(tierProgress(buildMilestones({ ...all, signs: 24 })).tier?.name).toBe('Gold');
  });
  it('counts a badge the app already granted as unlocked', () => {
    const first = buildMilestones({ ...empty, earnedBadges: ['first_sign'] }).find((item) => item.key === 'first_sign');
    expect(first).toMatchObject({ unlocked: true, current: 1, target: 1 });
  });
  it('leaves out a track that has nothing to count', () => {
    expect(buildMilestones({ ...empty, manualTotal: 0 }).some((item) => item.key === 'manual')).toBe(false);
  });
});

describe('team roster numbers', () => {
  it('counts invites as sent, opened and joined, never a revoked one', () => {
    expect(inviteFunnel([{ status: 'Sent' }, { status: 'Opened' }, { status: 'Joined' }, { status: 'Joined' }, { status: 'Revoked' }])).toEqual({ sent: 4, opened: 3, joined: 2 });
    expect(inviteFunnel(null)).toEqual({ sent: 0, opened: 0, joined: 0 });
  });
  it('separates accounts with no profile photo', () => {
    const people = [{ avatar_url: 'https://x/a.jpg' }, { avatar_url: null }, { avatar_url: '  ' }];
    expect(filterByPhoto(people, 'with')).toHaveLength(1);
    expect(filterByPhoto(people, 'missing')).toHaveLength(2);
    expect(filterByPhoto(people, 'all')).toHaveLength(3);
  });
});
