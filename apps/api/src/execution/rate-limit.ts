// Per-user sliding-window rate limits for running code.
//
// Phase A only: the window lives in this process's memory, so each API process counts on its
// own and a restart forgets every window. Several processes behind a load balancer would each
// allow the full limit; move this to Redis before scaling out.

export interface RateLimit {
  /** Requests allowed per window. */
  max: number;
  windowMs: number;
}

/** `at` identifies the counted request, so it can be refunded exactly. */
export type RateLimitResult = { ok: true; at: number } | { ok: false; retryAfterSeconds: number };

export interface RateLimiter {
  /** Counts one request for `key` if it fits in the window. */
  take(key: string): RateLimitResult;
  /** Gives back the request `take` counted at `at`, for one that ended up costing nothing. */
  refund(key: string, at: number): void;
}

export function createRateLimiter(
  { max, windowMs }: RateLimit,
  now: () => number = Date.now,
): RateLimiter {
  const hits = new Map<string, number[]>();
  let lastSweep = now();

  // Forget users idle for a whole window, at most once per window, so the map stays bounded
  // by the users active in the last two windows.
  function sweep(at: number): void {
    if (at - lastSweep < windowMs) return;
    lastSweep = at;
    for (const [key, times] of hits) {
      if (times[times.length - 1]! <= at - windowMs) hits.delete(key);
    }
  }

  return {
    take(key) {
      const at = now();
      sweep(at);
      const recent = (hits.get(key) ?? []).filter((t) => t > at - windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        const retryAfterMs = recent[0]! + windowMs - at;
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
      }
      recent.push(at);
      hits.set(key, recent);
      return { ok: true, at };
    },
    refund(key, at) {
      const times = hits.get(key);
      const index = times?.indexOf(at) ?? -1;
      if (index >= 0) times!.splice(index, 1);
    },
  };
}
