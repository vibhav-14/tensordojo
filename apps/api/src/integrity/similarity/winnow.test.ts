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
});
