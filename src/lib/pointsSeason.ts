import { POINTS_START_ISO } from '@/config/swagRewards';

/** Arizona has no daylight saving, so America/Phoenix is always seven hours behind UTC. */
const AZ_OFFSET_MS = 7 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const POINTS_START_MS = Date.parse(POINTS_START_ISO);
/** Day 1 is Jan 1 in Arizona; it closes when Jan 2 starts there. */
export const DAY1_END_MS = POINTS_START_MS + DAY_MS;

export function pointsStarted(now: number = Date.now()): boolean {
  return now >= POINTS_START_MS;
}

export function day1IsFinal(now: number = Date.now()): boolean {
  return now >= DAY1_END_MS;
}

/** Whole days and hours left before points start, or null once they have. */
export function countdownToStart(now: number = Date.now()): { days: number; hours: number } | null {
  const left = POINTS_START_MS - now;
  if (left <= 0) return null;
  const hoursLeft = Math.ceil(left / HOUR_MS);
  return { days: Math.floor(hoursLeft / 24), hours: hoursLeft % 24 };
}

export function countdownLabel(now: number = Date.now()): string | null {
  const left = countdownToStart(now);
  if (!left) return null;
  const days = `${left.days} ${left.days === 1 ? 'day' : 'days'}`;
  const hours = `${left.hours} ${left.hours === 1 ? 'hour' : 'hours'}`;
  if (left.days === 0) return hours;
  return left.hours === 0 ? days : `${days} ${hours}`;
}

/** Monday of the current week in Arizona, as YYYY-MM-DD. This Week resets there at 12:00 AM. */
export function azWeekStart(now: number = Date.now()): string {
  const az = new Date(now - AZ_OFFSET_MS);
  const sinceMonday = (az.getUTCDay() + 6) % 7;
  az.setUTCDate(az.getUTCDate() - sinceMonday);
  return az.toISOString().slice(0, 10);
}

export interface BoardRow {
  user_id: string;
  totalPoints: number;
}

export interface RankedRow<T extends BoardRow> {
  entry: T;
  /** Null while nobody has a point: there is no order to show yet. */
  rank: number | null;
}

/**
 * Everyone on the roster stays on the board, including people at 0.
 * Equal points share a rank. The top three podium shows only once someone has scored.
 */
export function rankBoard<T extends BoardRow>(rows: T[]): { ranked: RankedRow<T>[]; anyPoints: boolean; showPodium: boolean } {
  const anyPoints = rows.some((row) => row.totalPoints > 0);
  const ranked: RankedRow<T>[] = [];
  rows.forEach((entry, i) => {
    if (!anyPoints) {
      ranked.push({ entry, rank: null });
      return;
    }
    const prev = ranked[i - 1];
    ranked.push({ entry, rank: prev && prev.entry.totalPoints === entry.totalPoints ? prev.rank : i + 1 });
  });
  return { ranked, anyPoints, showPodium: anyPoints && rows.length >= 3 };
}

export interface Day1Row {
  user_id: string;
  full_name: string | null;
  nickname: string | null;
  total_points: number;
}

export interface Day1Status {
  phase: 'before' | 'live' | 'final';
  /** Rookies level on the top score; empty until a rookie has scored. */
  leaders: Day1Row[];
  leaderPoints: number;
  /** Only for a signed-in rookie once Day 1 has begun. */
  mine: { points: number; holdsFirst: boolean; behind: number } | null;
}

/** Where the Day 1 rookie race stands, from the Jan 1 (AZ) rookie standings. */
export function day1Status(rows: Day1Row[], userId: string | null | undefined, now: number = Date.now()): Day1Status {
  if (!pointsStarted(now)) return { phase: 'before', leaders: [], leaderPoints: 0, mine: null };
  const leaderPoints = rows.reduce((top, row) => Math.max(top, Number(row.total_points) || 0), 0);
  const leaders = leaderPoints > 0 ? rows.filter((row) => (Number(row.total_points) || 0) === leaderPoints) : [];
  const me = userId ? rows.find((row) => row.user_id === userId) : undefined;
  const points = me ? Number(me.total_points) || 0 : 0;
  return {
    phase: day1IsFinal(now) ? 'final' : 'live',
    leaders,
    leaderPoints,
    mine: me ? { points, holdsFirst: leaderPoints > 0 && points === leaderPoints, behind: Math.max(0, leaderPoints - points) } : null,
  };
}
