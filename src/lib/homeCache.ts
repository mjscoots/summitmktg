/**
 * Last-known home data, kept on this device per signed-in person so the home
 * can paint real content at once while the fresh copy loads. Read-only data
 * that the person already sees; nothing here is sent anywhere.
 */
const PREFIX = 'trnty_home_v1';

/** How long the home may show placeholders before it gives up waiting. */
export const HOME_LOAD_LIMIT_MS = 4000;

export function readHomeCache<T>(name: string, userId: string | null | undefined): T | null {
  if (!userId) return null;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}:${name}:${userId}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeHomeCache<T>(name: string, userId: string | null | undefined, value: T): void {
  if (!userId) return;
  try {
    window.localStorage.setItem(`${PREFIX}:${name}:${userId}`, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; the home still works without the cache.
  }
}
