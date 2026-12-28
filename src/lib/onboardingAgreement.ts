/** Dec 17 2026 00:00 Arizona. Accounts created from this moment use the info-first entry gate. */
export const NEW_REP_SINCE = '2026-12-17T07:00:00Z';

export function isNewRep(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && created >= Date.parse(NEW_REP_SINCE);
}

/**
 * Who gets the "confirm your info" step before paperwork: new accounts only, never owners,
 * admins or a preview. The paperwork step itself is for everyone but the owner and has no skip.
 */
export function usesNewRepFlow(
  createdAt: string | null | undefined,
  realRole: string,
  isViewingAs: boolean,
): boolean {
  return !isViewingAs && realRole !== 'owner' && realRole !== 'admin' && isNewRep(createdAt);
}

/** Owner rule, Dec 28 2026: only the owner is exempt from signing paperwork. Every other role signs. */
export function isPaperworkExempt(realRole: string | null | undefined): boolean {
  return realRole === 'owner';
}
