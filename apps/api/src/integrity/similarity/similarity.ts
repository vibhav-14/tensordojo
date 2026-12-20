// Pairwise similarity over winnowing fingerprints, for human review after a contest.
//
// Each submission becomes a set of fingerprint hashes. Hashes found in the boilerplate (the
// problem's starter code and common templates) never count. Two scores come out of a pair:
// the Jaccard index of the two sets, and the containment of each set in the other, which
// stays high when one solution is pasted inside a longer one. Nothing here decides anything:
// the output is a ranked list of evidence for a reviewer.
import { tokenizeCpp } from "./cpp-tokenizer.js";
import { tokenizePython } from "./python-tokenizer.js";
import type { Language, Token, TokenizeOptions } from "./tokens.js";
import { type Fingerprint, type WinnowParameters, fingerprint, kgramHashes } from "./winnow.js";

export interface SourceFile {
  language: Language;
  source: string;
}

export interface Submission extends SourceFile {
  id: string;
}

export interface SimilarityOptions extends Partial<WinnowParameters>, TokenizeOptions {
  /** Starter code and common templates; any k-gram found in them is ignored everywhere. */
  boilerplate?: readonly SourceFile[];
  /** Flag a pair whose Jaccard index reaches this. */
  jaccardThreshold?: number;
  /** Flag a pair when either file's containment in the other reaches this. */
  containmentThreshold?: number;
  /** Never flag a pair sharing fewer fingerprints than this, however high its scores. */
  minSharedFingerprints?: number;
  /**
   * In all-pairs mode, a fingerprint found in more than this fraction of the submissions is
   * treated as boilerplate nobody listed (the obvious way to read the input, say). It only
   * applies from COMMON_FINGERPRINT_MIN_SUBMISSIONS submissions up.
   */
  commonFraction?: number;
}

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

export interface PairScores {
  /** Shared fingerprints over all fingerprints of either file. */
  jaccard: number;
  /** The share of a's fingerprints that b also has. */
  containmentAInB: number;
  /** The share of b's fingerprints that a also has. */
  containmentBInA: number;
  sharedFingerprints: number;
}

export interface PairEvidence extends PairScores {
  a: string;
  b: string;
  /** Ordered by their position in a. */
  regions: MatchedRegion[];
}

export interface ReferenceMatch {
  submissionId: string;
  /** The closest reference, or null when no reference shares a single fingerprint. */
  best: PairEvidence | null;
  /** The closest reference's score (see `pairScore`); 0 without one. */
  score: number;
  flagged: boolean;
}

export const DEFAULT_OPTIONS = {
  k: 5,
  w: 4,
  jaccardThreshold: 0.5,
  containmentThreshold: 0.7,
  minSharedFingerprints: 8,
  commonFraction: 0.1,
} as const;

/** Below this many submissions no fingerprint is too common to count. */
export const COMMON_FINGERPRINT_MIN_SUBMISSIONS = 200;

type Resolved = Required<Omit<SimilarityOptions, "boilerplate" | "keepIntegersUpTo">> &
  Pick<SimilarityOptions, "boilerplate" | "keepIntegersUpTo">;

interface Prepared {
  id: string;
  tokens: Token[];
  fingerprints: Fingerprint[];
  /** Distinct fingerprint hashes, boilerplate removed. */
  hashes: Set<number>;
}

const TOKENIZERS: Record<Language, (source: string, options: TokenizeOptions) => Token[]> = {
  python: tokenizePython,
  cpp: tokenizeCpp,
};

function resolve(options: SimilarityOptions): Resolved {
  // An option passed as undefined (from an unset config value, say) keeps its default.
  const given = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined));
  const resolved: Resolved = { ...DEFAULT_OPTIONS, ...given };
  for (const name of ["k", "w"] as const) {
    if (!Number.isInteger(resolved[name]) || resolved[name] < 1) {
      throw new RangeError(`similarity option ${name} must be a positive integer`);
    }
  }
  return resolved;
}

function tokenize(file: SourceFile, options: Resolved): Token[] {
  return TOKENIZERS[file.language](file.source, options);
}

/** Every k-gram hash of the boilerplate files, not only the winnowed ones, so none slips by. */
function boilerplateHashes(resolved: Resolved): Set<number> {
  const hashes = new Set<number>();
  for (const file of resolved.boilerplate ?? []) {
    for (const hash of kgramHashes(tokenize(file, resolved), resolved.k)) hashes.add(hash);
  }
  return hashes;
}

function prepare(submission: Submission, options: Resolved, ignored: Set<number>): Prepared {
  const tokens = tokenize(submission, options);
  const fingerprints = fingerprint(tokens, options).filter(({ hash }) => !ignored.has(hash));
  return {
    id: submission.id,
    tokens,
    fingerprints,
    hashes: new Set(fingerprints.map(({ hash }) => hash)),
  };
}

function scores(sizeA: number, sizeB: number, shared: number): PairScores {
  const union = sizeA + sizeB - shared;
  return {
    jaccard: union === 0 ? 0 : shared / union,
    containmentAInB: sizeA === 0 ? 0 : shared / sizeA,
    containmentBInA: sizeB === 0 ? 0 : shared / sizeB,
    sharedFingerprints: shared,
  };
}

/** The ranking score: the larger containment, which is never below the Jaccard index. */
export const pairScore = (s: PairScores): number => Math.max(s.containmentAInB, s.containmentBInA);

function isFlagged(s: PairScores, options: Resolved): boolean {
  return (
    s.sharedFingerprints >= options.minSharedFingerprints &&
    (s.jaccard >= options.jaccardThreshold || pairScore(s) >= options.containmentThreshold)
  );
}

const byScoreThenJaccard = (x: PairScores, y: PairScores) =>
  pairScore(y) - pairScore(x) || y.jaccard - x.jaccard;

interface TokenSpan {
  aStart: number;
  aEnd: number;
  bStart: number;
  bEnd: number;
}

/** A hash repeated more often than this in a pair is a repetitive idiom; it starts no region. */
const MAX_OCCURRENCE_PAIRS = 16;

const overlap = (start1: number, end1: number, start2: number, end2: number) =>
  Math.max(0, Math.min(end1, end2) - Math.max(start1, start2) + 1);

/**
 * The matched stretches of two files, as line ranges.
 *
 * Every shared fingerprint is a k-token match, at every place its hash occurs in each file.
 * Matches that continue each other in both files (the next starts within a window of the
 * last, moving forward in b too) chain into a stretch. Longest stretches are taken first, and
 * a stretch overlapping a taken one by k tokens or more, in either file, is dropped, so each
 * stretch of code is paired with at most one other.
 */
function matchedRegions(a: Prepared, b: Prepared, shared: Set<number>, options: Resolved) {
  const { k, w } = options;
  const startsByHash = (doc: Prepared) => {
    const starts = new Map<number, number[]>();
    for (const { hash, start } of doc.fingerprints) {
      if (shared.has(hash)) (starts.get(hash) ?? starts.set(hash, []).get(hash)!).push(start);
    }
    return starts;
  };
  const inB = startsByHash(b);
  const matches: TokenSpan[] = [];
  for (const [hash, aStarts] of startsByHash(a)) {
    const bStarts = inB.get(hash) ?? [];
    if (aStarts.length * bStarts.length > MAX_OCCURRENCE_PAIRS) continue;
    for (const aStart of aStarts) {
      for (const bStart of bStarts) {
        matches.push({ aStart, aEnd: aStart + k - 1, bStart, bEnd: bStart + k - 1 });
      }
    }
  }
  matches.sort((x, y) => x.aStart - y.aStart || x.bStart - y.bStart);

  const chains: (TokenSpan & { lastBStart: number })[] = [];
  for (const m of matches) {
    const chain = chains.find(
      (c) => m.aStart <= c.aEnd + w && m.bStart >= c.lastBStart && m.bStart <= c.bEnd + w,
    );
    if (chain === undefined) {
      chains.push({ ...m, lastBStart: m.bStart });
    } else {
      chain.aEnd = Math.max(chain.aEnd, m.aEnd);
      chain.bEnd = Math.max(chain.bEnd, m.bEnd);
      chain.lastBStart = m.bStart;
    }
  }

  const taken: TokenSpan[] = [];
  for (const c of chains.sort((x, y) => y.aEnd - y.aStart - (x.aEnd - x.aStart))) {
    const clashes = taken.some(
      (t) =>
        overlap(c.aStart, c.aEnd, t.aStart, t.aEnd) >= k ||
        overlap(c.bStart, c.bEnd, t.bStart, t.bEnd) >= k,
    );
    if (!clashes) taken.push(c);
  }
  const lines = (tokens: Token[], start: number, end: number): LineRange => ({
    start: tokens[start]!.line,
    end: tokens[end]!.line,
  });
  return taken
    .sort((x, y) => x.aStart - y.aStart)
    .map((t) => ({ a: lines(a.tokens, t.aStart, t.aEnd), b: lines(b.tokens, t.bStart, t.bEnd) }));
}

function evidence(a: Prepared, b: Prepared, s: PairScores, options: Resolved): PairEvidence {
  const shared = new Set([...a.hashes].filter((hash) => b.hashes.has(hash)));
  return { a: a.id, b: b.id, ...s, regions: matchedRegions(a, b, shared, options) };
}

/** Scores and matched regions of one pair, whatever the thresholds. */
export function comparePair(
  a: Submission,
  b: Submission,
  options: SimilarityOptions = {},
): PairEvidence {
  const resolved = resolve(options);
  const ignored = boilerplateHashes(resolved);
  const pa = prepare(a, resolved, ignored);
  const pb = prepare(b, resolved, ignored);
  let shared = 0;
  for (const hash of pa.hashes) if (pb.hashes.has(hash)) shared++;
  return evidence(pa, pb, scores(pa.hashes.size, pb.hashes.size, shared), resolved);
}

/**
 * Every pair of submissions above the thresholds, strongest first. An inverted index from
 * fingerprint to submissions counts shared fingerprints per pair, so pairs with nothing in
 * common cost nothing.
 */
export function findSimilarPairs(
  submissions: readonly Submission[],
  options: SimilarityOptions = {},
): PairEvidence[] {
  const resolved = resolve(options);
  const ignored = boilerplateHashes(resolved);
  const docs = submissions.map((s) => prepare(s, resolved, ignored));
  const n = docs.length;

  const holders = new Map<number, number[]>();
  docs.forEach((doc, index) => {
    for (const hash of doc.hashes)
      (holders.get(hash) ?? holders.set(hash, []).get(hash)!).push(index);
  });

  const commonLimit =
    n >= COMMON_FINGERPRINT_MIN_SUBMISSIONS ? resolved.commonFraction * n : Infinity;
  for (const [hash, holding] of holders) {
    if (holding.length <= commonLimit) continue;
    for (const index of holding) docs[index]!.hashes.delete(hash);
    holders.delete(hash);
  }

  // For each submission, count fingerprints shared with every later one in a dense array,
  // touching only the submissions that share something.
  const shared = new Uint32Array(n);
  const touched: number[] = [];
  const flagged: PairEvidence[] = [];
  docs.forEach((doc, i) => {
    for (const hash of doc.hashes) {
      for (const j of holders.get(hash)!) {
        if (j <= i) continue;
        if (shared[j] === 0) touched.push(j);
        shared[j] = shared[j]! + 1;
      }
    }
    for (const j of touched) {
      const other = docs[j]!;
      const s = scores(doc.hashes.size, other.hashes.size, shared[j]!);
      if (isFlagged(s, resolved)) flagged.push(evidence(doc, other, s, resolved));
      shared[j] = 0;
    }
    touched.length = 0;
  });
  return flagged.sort(byScoreThenJaccard);
}

/**
 * Each submission's closest reference solution (for example, solutions written by AI models
 * before the contest), strongest first. In each result, a is the submission and b the
 * reference.
 */
export function compareWithReferences(
  submissions: readonly Submission[],
  references: readonly Submission[],
  options: SimilarityOptions = {},
): ReferenceMatch[] {
  const resolved = resolve(options);
  const ignored = boilerplateHashes(resolved);
  const refs = references.map((r) => prepare(r, resolved, ignored));
  const holders = new Map<number, number[]>();
  refs.forEach((ref, index) => {
    for (const hash of ref.hashes)
      (holders.get(hash) ?? holders.set(hash, []).get(hash)!).push(index);
  });

  return submissions
    .map((submission): ReferenceMatch => {
      const doc = prepare(submission, resolved, ignored);
      const sharedByRef = new Map<number, number>();
      for (const hash of doc.hashes) {
        for (const index of holders.get(hash) ?? []) {
          sharedByRef.set(index, (sharedByRef.get(index) ?? 0) + 1);
        }
      }
      let best: { index: number; scores: PairScores } | undefined;
      for (const [index, shared] of sharedByRef) {
        const s = scores(doc.hashes.size, refs[index]!.hashes.size, shared);
        if (best === undefined || byScoreThenJaccard(s, best.scores) < 0)
          best = { index, scores: s };
      }
      if (best === undefined) return { submissionId: doc.id, best: null, score: 0, flagged: false };
      return {
        submissionId: doc.id,
        best: evidence(doc, refs[best.index]!, best.scores, resolved),
        score: pairScore(best.scores),
        flagged: isFlagged(best.scores, resolved),
      };
    })
    .sort((x, y) => y.score - x.score);
}
