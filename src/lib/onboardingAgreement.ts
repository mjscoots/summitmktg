/** Dec 17 2026 00:00 Arizona. Accounts created from this moment use the info-first entry gate. */
export const NEW_REP_SINCE = '2026-12-17T07:00:00Z';

export function isNewRep(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && created >= Date.parse(NEW_REP_SINCE);
}

/** Owners, admins and anyone previewing another account never see the new-rep entry gate. */
export function usesNewRepFlow(
  createdAt: string | null | undefined,
  realRole: string,
  isViewingAs: boolean,
): boolean {
  return !isViewingAs && realRole !== 'owner' && realRole !== 'admin' && isNewRep(createdAt);
}

/** Signing is optional: a skip is remembered on this device for one person and one paperwork version. */
export function agreementSkipKey(userId: string, versionId: string): string {
  return `agreement_skipped_${userId}_${versionId}`;
}

export function hasSkippedAgreement(userId?: string | null, versionId?: string | null): boolean {
  if (!userId || !versionId) return false;
  try {
    return localStorage.getItem(agreementSkipKey(userId, versionId)) === '1';
  } catch {
    return false;
  }
}

export function skipAgreement(userId?: string | null, versionId?: string | null): void {
  if (!userId || !versionId) return;
  try {
    localStorage.setItem(agreementSkipKey(userId, versionId), '1');
  } catch {
    /* Without device storage the skip lasts for this visit only. */
  }
}
