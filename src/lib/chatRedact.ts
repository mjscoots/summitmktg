/**
 * Dec 4 2026: the 2027 signed count is hidden from chat (Mathew's order).
 * Scheduled Trinity HQ digests still carry a line like
 * "14 people are signed for 2027 so far." This strips that sentence on
 * screen only; the stored message is untouched.
 */
const SIGNED_COUNT = /\b\d+\s+(?:people|persons?|reps?)\s+(?:are|is|have|has)\s+(?:been\s+)?signed\s+for\s+20\d\d(?:\s+so\s+far)?\s*[.!]?\s*/gi;

export function hideSignedCount(text: string | null | undefined): string {
  if (!text) return text ?? '';
  return text.replace(SIGNED_COUNT, '').replace(/^\s+/, '');
}
