// Matched regions: which lines of one file match which lines of the other.
import type { Token } from "./tokens.js";
import type { Fingerprint } from "./winnow.js";

/** 1-based, inclusive line range in an original file. */
export interface LineRange {
  start: number;
  end: number;
}

/** One stretch of matching code, as lines of the first file and of the second. */
export interface MatchedRegion {
  a: LineRange;
  b: LineRange;
}

export interface RegionEvidence {
  /** At most MAX_REGIONS_PER_PAIR, the longest ones, ordered by their position in a. */
  regions: MatchedRegion[];
  /**
   * Shared fingerprints left out of the regions because they repeat too often in the pair
   * (more than MAX_OCCURRENCE_PAIRS ways to pair them up). They still count in the scores.
   */
  repetitiveFingerprints: number;
}

export interface FingerprintedFile {
  tokens: readonly Token[];
  fingerprints: readonly Fingerprint[];
}

/** A hash repeated more often than this in a pair is a repetitive idiom; it starts no region. */
export const MAX_OCCURRENCE_PAIRS = 16;
/** Enough regions for any real review; a pair needing more is a copy whatever they show. */
export const MAX_REGIONS_PER_PAIR = 50;

interface Chain {
  aStart: number;
  aEnd: number;
  bStart: number;
  bEnd: number;
  lastBStart: number;
}

const overlap = (start1: number, end1: number, start2: number, end2: number) =>
  Math.max(0, Math.min(end1, end2) - Math.max(start1, start2) + 1);

function startsByHash(file: FingerprintedFile, shared: ReadonlySet<number>) {
  const starts = new Map<number, number[]>();
  for (const { hash, start } of file.fingerprints) {
    if (shared.has(hash)) (starts.get(hash) ?? starts.set(hash, []).get(hash)!).push(start);
  }
  return starts;
}

/**
 * The matched stretches of two files, as line ranges.
 *
 * Every shared fingerprint is a k-token match, at every place its hash occurs in each file.
 * Matches that continue each other in both files (the next starts within a window of the
 * last, moving forward in b too) chain into a stretch. Chains are looked up by diagonal
 * (bStart - aStart), within w of the match's own, so chaining stays linear in the matches.
 * Longest stretches are taken first, and a stretch overlapping a taken one by k tokens or
 * more, in either file, is dropped, so each stretch of code is paired with at most one other.
 */
export function matchedRegions(
  a: FingerprintedFile,
  b: FingerprintedFile,
  shared: ReadonlySet<number>,
  { k, w }: { k: number; w: number },
): RegionEvidence {
  const inB = startsByHash(b, shared);
  const matches: { aStart: number; bStart: number }[] = [];
  let repetitiveFingerprints = 0;
  for (const [hash, aStarts] of startsByHash(a, shared)) {
    const bStarts = inB.get(hash) ?? [];
    if (aStarts.length * bStarts.length > MAX_OCCURRENCE_PAIRS) {
      repetitiveFingerprints++;
      continue;
    }
    for (const aStart of aStarts) for (const bStart of bStarts) matches.push({ aStart, bStart });
  }
  matches.sort((x, y) => x.aStart - y.aStart || x.bStart - y.bStart);

  const chains: Chain[] = [];
  const byDiagonal = new Map<number, Chain>();
  for (const { aStart, bStart } of matches) {
    const diagonal = bStart - aStart;
    let chain: Chain | undefined;
    for (let d = diagonal - w; d <= diagonal + w && chain === undefined; d++) {
      const c = byDiagonal.get(d);
      if (c && aStart <= c.aEnd + w && bStart >= c.lastBStart && bStart <= c.bEnd + w) chain = c;
    }
    if (chain === undefined) {
      chain = { aStart, aEnd: aStart + k - 1, bStart, bEnd: bStart + k - 1, lastBStart: bStart };
      chains.push(chain);
    } else {
      chain.aEnd = Math.max(chain.aEnd, aStart + k - 1);
      chain.bEnd = Math.max(chain.bEnd, bStart + k - 1);
      chain.lastBStart = bStart;
    }
    byDiagonal.set(diagonal, chain);
  }

  const taken: Chain[] = [];
  chains.sort((x, y) => y.aEnd - y.aStart - (x.aEnd - x.aStart));
  for (const c of chains) {
    if (taken.length === MAX_REGIONS_PER_PAIR) break;
    const clashes = taken.some(
      (t) =>
        overlap(c.aStart, c.aEnd, t.aStart, t.aEnd) >= k ||
        overlap(c.bStart, c.bEnd, t.bStart, t.bEnd) >= k,
    );
    if (!clashes) taken.push(c);
  }

  const lines = (tokens: readonly Token[], start: number, end: number): LineRange => ({
    start: tokens[start]!.line,
    end: tokens[end]!.endLine ?? tokens[end]!.line,
  });
  const regions = taken
    .sort((x, y) => x.aStart - y.aStart)
    .map((t) => ({ a: lines(a.tokens, t.aStart, t.aEnd), b: lines(b.tokens, t.bStart, t.bEnd) }));
  return { regions, repetitiveFingerprints };
}
