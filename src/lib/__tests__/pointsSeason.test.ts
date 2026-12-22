import { describe, expect, it } from 'bun:test';
import { azWeekStart, countdownLabel, countdownToStart, day1Status, pointsStarted, rankBoard } from '@/lib/pointsSeason';

const at = (iso: string) => Date.parse(iso);

describe('points start Jan 1, 2027 Arizona time', () => {
  it('is not started one second before midnight AZ and is started at midnight AZ', () => {
    expect(pointsStarted(at('2027-01-01T06:59:59Z'))).toBe(false);
    expect(pointsStarted(at('2027-01-01T07:00:00Z'))).toBe(true);
  });

  it('counts down in days and hours and stops at the start', () => {
    expect(countdownToStart(at('2026-12-22T07:00:00Z'))).toEqual({ days: 10, hours: 0 });
    expect(countdownLabel(at('2026-12-30T04:00:00Z'))).toBe('2 days 3 hours');
    expect(countdownLabel(at('2027-01-01T06:30:00Z'))).toBe('1 hour');
    expect(countdownLabel(at('2027-01-01T07:00:00Z'))).toBeNull();
  });
});

describe('This Week resets Monday 12:00 AM Arizona time', () => {
  it('keeps Sunday night in AZ in the old week and Monday 12:00 AM in the new one', () => {
    // Sunday Jan 3, 2027 11:30 PM AZ is already Monday in UTC.
    expect(azWeekStart(at('2027-01-04T06:30:00Z'))).toBe('2026-12-28');
    expect(azWeekStart(at('2027-01-04T07:00:00Z'))).toBe('2027-01-04');
    expect(azWeekStart(at('2027-01-08T20:00:00Z'))).toBe('2027-01-04');
  });
});

describe('everyone active is on the board', () => {
  const row = (user_id: string, totalPoints: number) => ({ user_id, totalPoints });

  it('lists the full roster at 0 with no podium and no ranks', () => {
    const board = rankBoard([row('a', 0), row('b', 0), row('c', 0), row('d', 0)]);
    expect(board.ranked).toHaveLength(4);
    expect(board.anyPoints).toBe(false);
    expect(board.showPodium).toBe(false);
    expect(board.ranked.every((r) => r.rank === null)).toBe(true);
  });

  it('shows the podium once someone has points, keeps people at 0, and shares tied ranks', () => {
    const board = rankBoard([row('a', 90), row('b', 40), row('c', 40), row('d', 0), row('e', 0)]);
    expect(board.showPodium).toBe(true);
    expect(board.ranked.map((r) => r.rank)).toEqual([1, 2, 2, 4, 4]);
  });
});

describe('Day 1 rookie Segway race', () => {
  const rows = [
    { user_id: 'r1', full_name: 'Ana Ruiz', nickname: null, total_points: 310 },
    { user_id: 'r2', full_name: 'Ben Cole', nickname: null, total_points: 250 },
    { user_id: 'r3', full_name: 'Cy Dunn', nickname: null, total_points: 0 },
  ];

  it('has no leader before Jan 1', () => {
    const status = day1Status(rows, 'r2', at('2026-12-31T20:00:00Z'));
    expect(status.phase).toBe('before');
    expect(status.leaders).toEqual([]);
    expect(status.mine).toBeNull();
  });

  it('on Jan 1 shows the top rookie and how far a rookie is behind', () => {
    const status = day1Status(rows, 'r2', at('2027-01-01T18:00:00Z'));
    expect(status.phase).toBe('live');
    expect(status.leaders.map((r) => r.user_id)).toEqual(['r1']);
    expect(status.mine).toEqual({ points: 250, holdsFirst: false, behind: 60 });
    expect(day1Status(rows, 'r1', at('2027-01-01T18:00:00Z')).mine?.holdsFirst).toBe(true);
  });

  it('shows nothing personal to someone who is not a rookie, and no leader while all rookies are at 0', () => {
    expect(day1Status(rows, 'manager-1', at('2027-01-01T18:00:00Z')).mine).toBeNull();
    const zero = day1Status(rows.map((r) => ({ ...r, total_points: 0 })), 'r3', at('2027-01-01T08:00:00Z'));
    expect(zero.leaders).toEqual([]);
    expect(zero.mine).toEqual({ points: 0, holdsFirst: false, behind: 0 });
  });

  it('is final from Jan 2 Arizona time', () => {
    expect(day1Status(rows, null, at('2027-01-02T06:59:00Z')).phase).toBe('live');
    expect(day1Status(rows, null, at('2027-01-02T07:00:00Z')).phase).toBe('final');
  });
});
