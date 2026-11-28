import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit.js";

function limiterAt(start: number) {
  let now = start;
  const limiter = createRateLimiter({ max: 2, windowMs: 60_000 }, () => now);
  return { limiter, advance: (ms: number) => (now += ms) };
}

describe("createRateLimiter", () => {
  // Catches: a fixed window that lets a burst through at the boundary, or a refused request
  // counted against the user so they stay blocked forever.
  it("frees a slot exactly when the oldest request leaves the window", () => {
    const { limiter, advance } = limiterAt(0);
    expect(limiter.take("u")).toEqual({ ok: true });
    advance(30_000);
    expect(limiter.take("u")).toEqual({ ok: true });
    advance(29_000);
    expect(limiter.take("u")).toEqual({ ok: false, retryAfterSeconds: 1 });
    advance(1_000);
    expect(limiter.take("u")).toEqual({ ok: true });
    expect(limiter.take("u")).toEqual({ ok: false, retryAfterSeconds: 30 });
  });

  // Catches: Retry-After rounding down to 0, which tells clients to retry immediately.
  it("rounds Retry-After up to whole seconds, at least 1", () => {
    const { limiter, advance } = limiterAt(0);
    limiter.take("u");
    limiter.take("u");
    advance(59_999);
    expect(limiter.take("u")).toEqual({ ok: false, retryAfterSeconds: 1 });
  });

  // Catches: one user's requests counting against another, or idle users forgotten too early.
  it("counts each key separately and survives the idle sweep", () => {
    const { limiter, advance } = limiterAt(0);
    limiter.take("a");
    limiter.take("a");
    expect(limiter.take("b")).toEqual({ ok: true });
    advance(59_000);
    limiter.take("c");
    advance(1_500);
    expect(limiter.take("a")).toEqual({ ok: true });
    expect(limiter.take("c")).toEqual({ ok: true });
    expect(limiter.take("c")).toEqual({ ok: false, retryAfterSeconds: 59 });
  });

  // Catches: a request the judge refused (busy) still using up the user's window.
  it("gives back the latest counted request on refund", () => {
    const { limiter } = limiterAt(0);
    limiter.take("u");
    limiter.take("u");
    limiter.refund("u");
    expect(limiter.take("u")).toEqual({ ok: true });
    expect(limiter.take("u")).toEqual({ ok: false, retryAfterSeconds: 60 });
    limiter.refund("unknown");
  });
});
