// A small per-key cache for computed contest results. Each key has a generation that
// `invalidate` bumps, so a computation that began before an invalidation never stores its
// (stale) result after it.

export interface ResultsCache<T> {
  /** The cached value for `key` if younger than the max age at `now`, else a fresh `compute()`. */
  get(key: string, now: number, compute: () => Promise<T>): Promise<T>;
  /** Drops `key`'s value; any computation already running for it will not be stored. */
  invalidate(key: string): void;
}

export function createResultsCache<T>(maxAgeMs: number): ResultsCache<T> {
  const entries = new Map<string, { at: number; value: T }>();
  const generations = new Map<string, number>();
  const generationOf = (key: string) => generations.get(key) ?? 0;

  return {
    async get(key, now, compute) {
      const cached = entries.get(key);
      if (cached && now - cached.at < maxAgeMs) return cached.value;
      const generation = generationOf(key);
      const value = await compute();
      if (generationOf(key) === generation) entries.set(key, { at: now, value });
      return value;
    },
    invalidate(key) {
      entries.delete(key);
      generations.set(key, generationOf(key) + 1);
    },
  };
}
