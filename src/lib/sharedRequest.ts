interface Entry {
  promise: Promise<unknown>;
  settledAt: number | null;
}

const entries = new Map<string, Entry>();

/**
 * One backend read per key at a time: callers that ask while it is running get the same answer
 * instead of sending the request again. With holdMs the answer is also reused for that long.
 * A failed read is never kept, so the next caller tries again.
 */
export function sharedRequest<T>(key: string, load: () => PromiseLike<T>, holdMs = 0): Promise<T> {
  const hit = entries.get(key);
  if (hit && (hit.settledAt === null || Date.now() - hit.settledAt < holdMs)) {
    return hit.promise as Promise<T>;
  }
  const entry: Entry = { promise: Promise.resolve(), settledAt: null };
  entry.promise = Promise.resolve()
    .then(load)
    .then(
      (value) => {
        entry.settledAt = Date.now();
        if (holdMs <= 0 && entries.get(key) === entry) entries.delete(key);
        return value;
      },
      (error) => {
        if (entries.get(key) === entry) entries.delete(key);
        throw error;
      },
    );
  entries.set(key, entry);
  return entry.promise as Promise<T>;
}

/** Drops kept answers: every key, or only the keys that start with the prefix. */
export function forgetShared(prefix?: string) {
  if (!prefix) {
    entries.clear();
    return;
  }
  for (const key of [...entries.keys()]) {
    if (key.startsWith(prefix)) entries.delete(key);
  }
}
