export interface ResourceSnapshot<T> {
  data: T | undefined;
  /** True once a read has finished for this person, whether it worked or not. */
  loaded: boolean;
  error: boolean;
}

const EMPTY = { data: undefined, loaded: false, error: false } as ResourceSnapshot<never>;

/**
 * One in-memory copy of a signed-in person's data, shared by every screen that reads it.
 * Screens show the copy at once and it is re-read in the background when older than staleMs.
 * It lives only in this tab's memory and is dropped when another person signs in.
 */
export function createUserResource<T>(load: (userId: string) => Promise<T>, staleMs: number) {
  let owner: string | null = null;
  let snapshot: ResourceSnapshot<T> = EMPTY;
  let fetchedAt = 0;
  let inFlight: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const claim = (userId: string) => {
    if (owner === userId) return;
    owner = userId;
    snapshot = EMPTY;
    fetchedAt = 0;
    inFlight = null;
  };

  const settle = (next: ResourceSnapshot<T>) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  /** Always reads again. A newer read replaces an older one that is still running. */
  const refresh = (userId: string): Promise<void> => {
    claim(userId);
    const run: Promise<void> = load(userId).then(
      (data) => {
        if (owner !== userId || inFlight !== run) return;
        inFlight = null;
        fetchedAt = Date.now();
        settle({ data, loaded: true, error: false });
      },
      () => {
        if (owner !== userId || inFlight !== run) return;
        inFlight = null;
        // Keep the last good data on a failed read so nothing relocks or disappears on a blip.
        settle({ data: snapshot.data, loaded: true, error: true });
      },
    );
    inFlight = run;
    return run;
  };

  return {
    /** Reads only when there is no fresh copy and no read already running. */
    ensure(userId: string) {
      claim(userId);
      if (inFlight) return;
      if (!snapshot.loaded || snapshot.error || Date.now() - fetchedAt > staleMs) void refresh(userId);
    },
    refresh,
    read(userId: string | null | undefined): ResourceSnapshot<T> {
      return userId && owner === userId ? snapshot : EMPTY;
    },
    /** Forgets the copy, so the next sign-in reads again even for the same person. */
    reset() {
      owner = null;
      snapshot = EMPTY;
      fetchedAt = 0;
      inFlight = null;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export type UserResource<T> = ReturnType<typeof createUserResource<T>>;
