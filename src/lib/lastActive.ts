/** Someone counts as active right now when their last activity is this recent. */
export const ACTIVE_NOW_WINDOW_MS = 5 * 60 * 1000;

function ageMs(lastActiveAt: string | null | undefined, now: number): number | null {
  if (!lastActiveAt) return null;
  const at = Date.parse(lastActiveAt);
  return Number.isFinite(at) ? Math.max(0, now - at) : null;
}

/** True only from the last-active time itself, never from a stored "active" flag. */
export function isActiveNow(lastActiveAt: string | null | undefined, now = Date.now()): boolean {
  const age = ageMs(lastActiveAt, now);
  return age !== null && age <= ACTIVE_NOW_WINDOW_MS;
}

/** "Just now", "5m ago", "2h ago", "3d ago" or "Never". */
export function formatLastActive(lastActiveAt: string | null | undefined, now = Date.now()): string {
  const age = ageMs(lastActiveAt, now);
  if (age === null) return 'Never';
  const mins = Math.floor(age / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
