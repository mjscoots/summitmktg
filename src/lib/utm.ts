/**
 * Landing overhaul, Dec 16 2026. First-touch campaign values for one visit.
 * They are kept in this browser tab only and are written into the existing
 * free-text story of an application. No new columns.
 */
const STORAGE_KEY = 'trnty_utm';
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'ttclid'] as const;

export type UtmKey = (typeof KEYS)[number];
export type UtmValues = Partial<Record<UtmKey, string>>;

function clean(input: unknown): UtmValues {
  const out: UtmValues = {};
  if (!input || typeof input !== 'object') return out;
  for (const key of KEYS) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === 'string' && value.trim()) out[key] = value.trim().slice(0, 100);
  }
  return out;
}

/** The stored set for this visit, or an empty object. */
export function readUtm(): UtmValues {
  try {
    return clean(JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null'));
  } catch {
    return {};
  }
}

/** Reads the URL once and keeps the first non-empty set seen in this tab. */
export function captureUtm(): UtmValues {
  const held = readUtm();
  if (Object.keys(held).length) return held;
  try {
    const params = new URLSearchParams(window.location.search);
    const found: Record<string, string> = {};
    for (const key of KEYS) {
      const value = params.get(key);
      if (value) found[key] = value;
    }
    const next = clean(found);
    if (Object.keys(next).length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return {};
  }
}

/** One story line per captured UTM value, in a fixed order. */
export function utmStoryLines(values: UtmValues = readUtm()): string[] {
  const labels: [UtmKey, string][] = [
    ['utm_source', 'UTM source'],
    ['utm_medium', 'UTM medium'],
    ['utm_campaign', 'UTM campaign'],
    ['utm_content', 'UTM content'],
    ['utm_term', 'UTM term'],
  ];
  return labels.filter(([key]) => values[key]).map(([key, label]) => `${label}: ${values[key]}`);
}
