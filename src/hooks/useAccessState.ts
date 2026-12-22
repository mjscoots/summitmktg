import { useUserResource } from '@/hooks/useUserResource';
import { accessStateResource, resetEntryChecks, type AccessState } from '@/lib/entryChecks';

export type { AccessState };

/**
 * Server-side truth about whether the signed-in person may use the app.
 * Loaded once per signed-in person, not per screen, and started with the other
 * entry checks as soon as the session is known.
 */
export function useAccessState(userId: string | null | undefined) {
  const read = useUserResource(accessStateResource, userId);
  return { state: read.data ?? null, loading: read.isLoading };
}

export function clearAccessStateCache() {
  resetEntryChecks();
}
