import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { UserResource } from '@/lib/userResource';

/** Reads a shared per-person resource: cached data shows at once, a stale copy is re-read in the background. */
export function useUserResource<T>(resource: UserResource<T>, userId: string | null | undefined) {
  const snapshot = useSyncExternalStore(resource.subscribe, () => resource.read(userId), () => resource.read(null));

  useEffect(() => {
    if (userId) resource.ensure(userId);
  }, [resource, userId]);

  const refresh = useCallback(
    () => (userId ? resource.refresh(userId) : Promise.resolve()),
    [resource, userId],
  );

  return {
    data: snapshot.data,
    // With nobody signed in there is nothing to wait for.
    isLoading: Boolean(userId) && !snapshot.loaded,
    error: snapshot.error,
    refresh,
  };
}
