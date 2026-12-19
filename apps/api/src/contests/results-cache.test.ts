import { describe, expect, it } from "vitest";
import { createResultsCache } from "./results-cache.js";

const MAX_AGE_MS = 5000;

/** A promise and the function that resolves it, to hold a computation open. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("createResultsCache", () => {
  // Catches: every poll recomputing, or a cached value served past its age.
  it("serves a value until it is too old", async () => {
    const cache = createResultsCache<string>(MAX_AGE_MS);
    expect(await cache.get("c", 0, async () => "first")).toBe("first");
    expect(await cache.get("c", MAX_AGE_MS - 1, async () => "second")).toBe("first");
    expect(await cache.get("c", MAX_AGE_MS, async () => "third")).toBe("third");
  });

  // Catches: a scoreboard computed before an attempt was recorded being stored after the
  // attempt cleared the cache, so the attempt stays missing for the whole max age.
  it("does not store a computation that an invalidation overtook", async () => {
    const cache = createResultsCache<string>(MAX_AGE_MS);
    const slow = deferred<string>();
    const stale = cache.get("c", 0, () => slow.promise);
    cache.invalidate("c");
    slow.resolve("before the attempt");
    expect(await stale).toBe("before the attempt");
    expect(await cache.get("c", 1, async () => "after the attempt")).toBe("after the attempt");
    // A computation that began after the invalidation is stored as usual.
    expect(await cache.get("c", 2, async () => "later")).toBe("after the attempt");
  });

  // Catches: one contest's invalidation dropping or blocking another contest's results.
  it("keeps keys apart", async () => {
    const cache = createResultsCache<string>(MAX_AGE_MS);
    await cache.get("a", 0, async () => "a1");
    await cache.get("b", 0, async () => "b1");
    cache.invalidate("a");
    expect(await cache.get("a", 1, async () => "a2")).toBe("a2");
    expect(await cache.get("b", 1, async () => "b2")).toBe("b1");
  });
});
