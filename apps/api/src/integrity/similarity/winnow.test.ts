import { describe, expect, it } from "vitest";
import { pick, seededRandom } from "./__fixtures__/random.js";
import type { Token } from "./tokens.js";
import { fingerprint, kgramHashes, winnow } from "./winnow.js";

const tokens = (text: string): Token[] => text.split(" ").map((t) => ({ text: t, line: 1 }));
const VOCABULARY = "if for while = + - * ( ) { } ; NUM STR return".split(" ");

describe("winnowing", () => {
  it("finds every shared run of w + k - 1 tokens, wherever it sits", () => {
    // The algorithm's guarantee: a copied stretch this long can never slip through.
    const random = seededRandom(7);
    const stream = (length: number) => Array.from({ length }, () => pick(random, VOCABULARY));
    for (const [k, w] of [
      [5, 4],
      [3, 2],
      [8, 6],
    ] as const) {
      for (let trial = 0; trial < 200; trial++) {
        const run = stream(w + k - 1);
        const a = [
          ...stream(Math.floor(random() * 40)),
          ...run,
          ...stream(Math.floor(random() * 40)),
        ];
        const b = [
          ...stream(Math.floor(random() * 40)),
          ...run,
          ...stream(Math.floor(random() * 40)),
        ];
        const hashesOf = (s: string[]) =>
          new Set(fingerprint(tokens(s.join(" ")), { k, w }).map((f) => f.hash));
        const inB = hashesOf(b);
        expect([...hashesOf(a)].some((h) => inB.has(h))).toBe(true);
      }
    }
  });

  it("matches a k-gram on the shape of its names, not their file-wide numbers", () => {
    // Reordering functions shifts placeholder numbers; the copy must still hash the same.
    const [copied] = kgramHashes(tokens("$0 = $0 + $1"), 5);
    expect(kgramHashes(tokens("$7 = $7 + $3"), 5)).toEqual([copied]);
    expect(kgramHashes(tokens("$0 = $1 + $0"), 5)).not.toEqual([copied]);
  });

  it("keeps one fingerprint for a file shorter than a window, and none below k tokens", () => {
    expect(fingerprint(tokens("a b c d e f"), { k: 5, w: 4 })).toHaveLength(1);
    expect(fingerprint(tokens("a b c d"), { k: 5, w: 4 })).toEqual([]);
  });

  it("keeps the rightmost minimum of each window, once", () => {
    expect(winnow([5, 1, 4, 1, 9, 2, 6], 3)).toEqual([1, 3, 5]);
  });

  it("keeps about 2 / (w + 1) of the hashes, never leaving a gap wider than w", () => {
    // Density is what the index costs; the gap bound is what makes the guarantee hold.
    const random = seededRandom(11);
    for (const w of [2, 4, 8]) {
      const hashes = Array.from({ length: 20_000 }, () => Math.floor(random() * 2 ** 52));
      const kept = winnow(hashes, w);
      const density = kept.length / hashes.length;
      expect(density).toBeGreaterThan(1.8 / (w + 1));
      expect(density).toBeLessThan(2.2 / (w + 1));
      for (let i = 1; i < kept.length; i++) expect(kept[i]! - kept[i - 1]!).toBeLessThanOrEqual(w);
    }
  });

  it("gives distinct k-grams distinct, well-spread hashes", () => {
    // A collision would match two files on code they do not share.
    const random = seededRandom(13);
    const names = Array.from({ length: 40 }, (_, i) => `t${i}`);
    const grams = new Map<string, number>();
    for (let i = 0; i < 100_000; i++) {
      const text = Array.from({ length: 5 }, () => pick(random, names)).join(" ");
      grams.set(text, kgramHashes(tokens(text), 5)[0]!);
    }
    const hashes = [...grams.values()];
    expect(new Set(hashes).size).toBe(grams.size);
    for (const bit of [0, 20, 21, 51]) {
      const share = hashes.filter((h) => Math.floor(h / 2 ** bit) % 2 === 1).length / hashes.length;
      expect(share).toBeGreaterThan(0.48);
      expect(share).toBeLessThan(0.52);
    }
    expect(Math.max(...hashes)).toBeLessThan(Number.MAX_SAFE_INTEGER);
  });

  it("treats a raw $ as text, so it never matches a renamed identifier", () => {
    expect(kgramHashes(tokens("$ = $ + $"), 5)).not.toEqual(kgramHashes(tokens("$0 = $0 + $0"), 5));
  });
});
