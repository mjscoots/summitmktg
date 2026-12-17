import { trackPublicMeta } from '@/lib/publicMetaPixel';

/**
 * Landing overhaul, Dec 16 2026. Client event hooks for the public front door.
 * Every event is announced on window as "trnty:track". Nothing here loads a
 * pixel script and no pixel ID is written in code.
 */
export type LandingEvent = 'landing_view' | 'seat_open' | 'seat_type' | 'seat_submit' | 'lead' | 'section_view';

/** Welcome clip shown after a seat request. Empty renders nothing. */
export const WELCOME_CLIP_URL = '';

type TikTokQueue = { track?: (event: string) => void };

/** True only when a TikTok ID is configured and its queue is already on the page. */
function tikTok(): TikTokQueue | null {
  const configured = Boolean(import.meta.env.VITE_TIKTOK_PIXEL_ID);
  const queue = (window as unknown as { ttq?: TikTokQueue }).ttq;
  if (!configured && !queue) return null;
  return queue && typeof queue.track === 'function' ? queue : null;
}

export function landingTrack(event: LandingEvent, data?: Record<string, string>): void {
  try {
    window.dispatchEvent(new CustomEvent('trnty:track', { detail: { event, ...data } }));
  } catch {
    /* older browsers */
  }
  try {
    if (event === 'lead') void trackPublicMeta('Lead');
    const ttq = tikTok();
    if (ttq) {
      if (event === 'lead') ttq.track?.('SubmitForm');
      if (event === 'seat_open') ttq.track?.('ClickButton');
    }
  } catch (err) {
    console.error('Landing tracking failed:', err);
  }
}
