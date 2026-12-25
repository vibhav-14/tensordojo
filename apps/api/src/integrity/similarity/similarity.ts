// Pairwise similarity over winnowing fingerprints, for human review after a contest.
//
// Each submission becomes a set of fingerprint hashes. Hashes found in the boilerplate (the
// problem's starter code and common templates) never count. Two scores come out of a pair:
// the Jaccard index of the two sets, and the containment of each set in the other, which
// stays high when one solution is pasted inside a longer one. Nothing here decides anything:
// the output is ranked evidence for a reviewer.
//
// A batch never fails because of one submission: a submission that is too big, malformed or
// breaks a tokeniser is listed as unscorable, with the reason, and the rest are compared.
import { tokenizeCpp } from "./cpp-tokenizer.js";
import { tokenizePython } from "./python-tokenizer.js";
import { type RegionEvidence, matchedRegions } from "./regions.js";
import type { Language, Token, TokenizeOptions } from "./tokens.js";
import { type Fingerprint, type WinnowParameters, fingerprint, kgramHashes } from "./winnow.js";

export type { LineRange, MatchedRegion, RegionEvidence } from "./regions.js";

export interface SourceFile {
  language: Language;
  source: string;
}

export interface Submission extends SourceFile {
  id: string;
  /**
   * Who wrote it. Two submissions by one author are never paired, and a fingerprint counts
   * each author once. Unset, each submission is its own author.
   */
  userId?: string;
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
   * Opt-in, off by default. In findSimilarPairs, ignore a fingerprint held by more than this
   * fraction of authors, as boilerplate nobody listed. Off because a large leak ring is
   * exactly such a fingerprint, and sock puppets could push any fingerprint over the line.
   */
  suppressCommonFraction?: number;
  /**
   * A fingerprint held by more than this fraction of authors (and by at least
   * WIDELY_SHARED_MIN_AUTHORS) is reported in `widelyShared`, its own review signal.
   */
  widelySharedFraction?: number;
  /**
   * findSimilarPairs computes matched regions for this many of the strongest pairs; the rest
   * carry `detail: null`, and comparePair gives any pair's regions on demand.
   */
  maxPairsWithRegions?: number;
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

export interface PairEvidence extends PairScores, RegionEvidence {
  a: string;
  b: string;
}

export interface FlaggedPair extends PairScores {
  a: string;
  b: string;
  /** Matched regions, for the strongest `maxPairsWithRegions` pairs only. */
  detail: RegionEvidence | null;
}

/** Submissions that share many fingerprints held by a large share of all authors. */
export interface WidelySharedGroup {
  submissionIds: string[];
  /** How many such fingerprints exactly this group holds. */
  sharedFingerprints: number;
}

export type UnscorableReason =
  "contains-nul" | "too-large" | "line-too-long" | "too-many-tokens" | "tokenizer-error";

export interface Unscorable {
  id: string;
  reason: UnscorableReason;
  detail: string;
}

export interface SimilarityReport {
  /** Flagged pairs, strongest first. */
  pairs: FlaggedPair[];
  /** Groups of submissions linked by flagged pairs, largest first; a ring shows up as one. */
  clusters: string[][];
  widelyShared: WidelySharedGroup[];
  unscorable: Unscorable[];
}

export interface ReferenceMatch {
  submissionId: string;
  /** The closest reference, or null when no reference shares a single fingerprint. */
  best: PairEvidence | null;
  /** The closest reference's score (see `pairScore`); 0 without one. */
  score: number;
  flagged: boolean;
}

export interface ReferenceReport {
  /** One per scorable submission, strongest first. */
  matches: ReferenceMatch[];
  /** Submissions and references that could not be scored. */
  unscorable: Unscorable[];
}

export const DEFAULT_OPTIONS = {
  k: 5,
  w: 4,
  jaccardThreshold: 0.5,
  containmentThreshold: 0.7,
  minSharedFingerprints: 8,
  widelySharedFraction: 0.1,
  maxPairsWithRegions: 100,
} as const;

/** A fingerprint held by two is a pair, which pair scoring already covers. */
export const WIDELY_SHARED_MIN_AUTHORS = 3;

/** Input limits: far beyond any real solution, and low enough to bound the work per file. */
export const LIMITS = {
  sourceChars: 256 * 1024,
  lineChars: 10_000,
  tokens: 100_000,
} as const;

/** Raised by comparePair for a submission that cannot be scored; batches list it instead. */
export class UnscorableSubmissionError extends Error {
  constructor(readonly unscorable: Unscorable) {
    super(`submission ${unscorable.id} is unscorable (${unscorable.reason}): ${unscorable.detail}`);
    this.name = "UnscorableSubmissionError";
  }
}

type Resolved = Required<
  Omit<SimilarityOptions, "boilerplate" | "keepIntegersUpTo" | "suppressCommonFraction">
> &
  Pick<SimilarityOptions, "boilerplate" | "keepIntegersUpTo" | "suppressCommonFraction">;

interface Prepared {
  id: string;
  owner: string;
  tokens: Token[];
  fingerprints: Fingerprint[];
  /** Distinct fingerprint hashes, boilerplate removed. */
  hashes: Set<number>;
}

const TOKENIZERS: Record<Language, (source: string, options: TokenizeOptions) => Token[]> = {
  python: tokenizePython,
  cpp: tokenizeCpp,
};

const isFraction = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
const isCount = (x: number) => Number.isInteger(x) && x >= 0;

function resolve(options: SimilarityOptions): Resolved {
  // An option passed as undefined (from an unset config value, say) keeps its default.
  const given = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined));
  const r: Resolved = { ...DEFAULT_OPTIONS, ...given };
  const checks: [string, boolean][] = [
    ["k", isCount(r.k) && r.k >= 1],
    ["w", isCount(r.w) && r.w >= 1],
    ["jaccardThreshold", isFraction(r.jaccardThreshold)],
    ["containmentThreshold", isFraction(r.containmentThreshold)],
    ["minSharedFingerprints", isCount(r.minSharedFingerprints)],
    ["widelySharedFraction", isFraction(r.widelySharedFraction)],
    ["maxPairsWithRegions", isCount(r.maxPairsWithRegions)],
    [
      "suppressCommonFraction",
      r.suppressCommonFraction === undefined || isFraction(r.suppressCommonFraction),
    ],
    ["keepIntegersUpTo", r.keepIntegersUpTo === undefined || isCount(r.keepIntegersUpTo)],
  ];
  for (const [name, valid] of checks) {
    if (!valid) throw new RangeError(`similarity option ${name} is out of range`);
  }
  return r;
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

/** Whether any line is longer than the limit, in one linear pass (a regex would backtrack). */
function hasLongLine(source: string): boolean {
  let length = 0;
  for (let i = 0; i < source.length; i++) {
    const code = source.charCodeAt(i);
    length = code === 0x0a || code === 0x0d ? 0 : length + 1;
    if (length > LIMITS.lineChars) return true;
  }
  return false;
}

/** Why a source cannot be scored, checked before any tokenising; undefined if it can. */
function inputProblem(source: string): Omit<Unscorable, "id"> | undefined {
  if (source.includes("\0"))
    return { reason: "contains-nul", detail: "the source holds a NUL character" };
  if (source.length > LIMITS.sourceChars) {
    return {
      reason: "too-large",
      detail: `${source.length} characters, over ${LIMITS.sourceChars}`,
    };
  }
  if (hasLongLine(source)) {
    return { reason: "line-too-long", detail: `a line is over ${LIMITS.lineChars} characters` };
  }
  return undefined;
}

/** The prepared submission, or why it cannot be scored. */
function prepare(
  submission: Submission,
  options: Resolved,
  ignored: Set<number>,
): Prepared | Unscorable {
  const { id } = submission;
  const problem = inputProblem(submission.source);
  if (problem !== undefined) return { id, ...problem };
  let tokens: Token[];
  try {
    tokens = tokenize(submission, options);
  } catch (error) {
    return { id, reason: "tokenizer-error", detail: String(error) };
  }
  if (tokens.length > LIMITS.tokens) {
    return {
      id,
      reason: "too-many-tokens",
      detail: `${tokens.length} tokens, over ${LIMITS.tokens}`,
    };
  }
  const fingerprints = fingerprint(tokens, options).filter(({ hash }) => !ignored.has(hash));
  return {
    id,
    owner: submission.userId ?? id,
    tokens,
    fingerprints,
    hashes: new Set(fingerprints.map(({ hash }) => hash)),
  };
}

const isUnscorable = (p: Prepared | Unscorable): p is Unscorable => "reason" in p;

/** Prepares a batch, setting aside what cannot be scored. */
function prepareAll(items: readonly Submission[], options: Resolved, ignored: Set<number>) {
  const prepared: Prepared[] = [];
  const unscorable: Unscorable[] = [];
  for (const item of items) {
    const p = prepare(item, options, ignored);
    if (isUnscorable(p)) unscorable.push(p);
    else prepared.push(p);
  }
  return { prepared, unscorable };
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

function regionsOf(a: Prepared, b: Prepared, options: Resolved): RegionEvidence {
  const shared = new Set([...a.hashes].filter((hash) => b.hashes.has(hash)));
  return matchedRegions(a, b, shared, options);
}

/**
 * Scores and matched regions of one pair, whatever the thresholds. Throws
 * UnscorableSubmissionError if either submission cannot be scored.
 */
export function comparePair(
  a: Submission,
  b: Submission,
  options: SimilarityOptions = {},
): PairEvidence {
  const resolved = resolve(options);
  const ignored = boilerplateHashes(resolved);
  const [pa, pb] = [a, b].map((s) => {
    const p = prepare(s, resolved, ignored);
    if (isUnscorable(p)) throw new UnscorableSubmissionError(p);
    return p;
  }) as [Prepared, Prepared];
  let shared = 0;
  for (const hash of pa.hashes) if (pb.hashes.has(hash)) shared++;
  const s = scores(pa.hashes.size, pb.hashes.size, shared);
  return { a: pa.id, b: pb.id, ...s, ...regionsOf(pa, pb, resolved) };
}

/** The index of the first element above `value` in an ascending list. */
function firstAbove(list: readonly number[], value: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (list[mid]! <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Connected components of the flagged pairs (union-find), largest first. */
function clustersOf(pairs: readonly FlaggedPair[]): string[][] {
  const parent = new Map<string, string>();
  const root = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    // Path compression keeps lookups short in a large ring.
    for (let y = x; y !== r;) {
      const next = parent.get(y)!;
      parent.set(y, r);
      y = next;
    }
    return r;
  };
  for (const { a, b } of pairs) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    parent.set(root(a), root(b));
  }
  const groups = new Map<string, string[]>();
  for (const id of parent.keys()) {
    const r = root(id);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(id);
  }
  return [...groups.values()].sort((x, y) => y.length - x.length);
}

/**
 * Every pair of submissions above the thresholds, strongest first, with the clusters they
 * form, the widely shared fingerprint groups, and what could not be scored. An inverted
 * index from fingerprint to submissions counts shared fingerprints per pair, so pairs with
 * nothing in common cost nothing.
 */
export function findSimilarPairs(
  submissions: readonly Submission[],
  options: SimilarityOptions = {},
): SimilarityReport {
  const resolved = resolve(options);
  const ignored = boilerplateHashes(resolved);
  const { prepared: docs, unscorable } = prepareAll(submissions, resolved, ignored);
  const n = docs.length;
  const authors = new Set(docs.map((d) => d.owner)).size;

  const holders = new Map<number, number[]>();
  docs.forEach((doc, index) => {
    for (const hash of doc.hashes) {
      (holders.get(hash) ?? holders.set(hash, []).get(hash)!).push(index);
    }
  });

  const widelyShared = new Map<string, number>();
  const widelySharedLimit = Math.max(
    WIDELY_SHARED_MIN_AUTHORS - 1,
    resolved.widelySharedFraction * authors,
  );
  const suppressLimit =
    resolved.suppressCommonFraction === undefined
      ? Infinity
      : resolved.suppressCommonFraction * authors;
  for (const [hash, holding] of holders) {
    if (holding.length <= Math.min(widelySharedLimit, suppressLimit)) continue;
    const holdingAuthors = new Set(holding.map((i) => docs[i]!.owner)).size;
    if (holdingAuthors > widelySharedLimit) {
      const key = holding.join(",");
      widelyShared.set(key, (widelyShared.get(key) ?? 0) + 1);
    }
    if (holdingAuthors > suppressLimit) {
      for (const index of holding) docs[index]!.hashes.delete(hash);
      holders.delete(hash);
    }
  }

  // For each submission, count fingerprints shared with every later one in a dense array,
  // touching only the submissions that share something.
  // Holder lists are in ascending order, so the later holders start just past i.
  const shared = new Uint32Array(n);
  const ownerIndex = new Map<string, number>();
  const owners = Int32Array.from(
    docs,
    (d) => ownerIndex.get(d.owner) ?? ownerIndex.set(d.owner, ownerIndex.size).get(d.owner)!,
  );
  const touched: number[] = [];
  const pairs: FlaggedPair[] = [];
  const pairDocs: [Prepared, Prepared][] = [];
  docs.forEach((doc, i) => {
    const owner = owners[i];
    for (const hash of doc.hashes) {
      const holding = holders.get(hash)!;
      for (let x = firstAbove(holding, i); x < holding.length; x++) {
        const j = holding[x]!;
        if (owners[j] === owner) continue;
        if (shared[j] === 0) touched.push(j);
        shared[j] = shared[j]! + 1;
      }
    }
    for (const j of touched) {
      const other = docs[j]!;
      const s = scores(doc.hashes.size, other.hashes.size, shared[j]!);
      if (isFlagged(s, resolved)) {
        pairs.push({ a: doc.id, b: other.id, ...s, detail: null });
        pairDocs.push([doc, other]);
      }
      shared[j] = 0;
    }
    touched.length = 0;
  });

  // Regions are the expensive part, so only the strongest pairs get them.
  const order = pairs
    .map((_, index) => index)
    .sort((x, y) => byScoreThenJaccard(pairs[x]!, pairs[y]!));
  const ranked = order.map((index, rank) => {
    const pair = pairs[index]!;
    if (rank >= resolved.maxPairsWithRegions) return pair;
    const [a, b] = pairDocs[index]!;
    return { ...pair, detail: regionsOf(a, b, resolved) };
  });

  return {
    pairs: ranked,
    clusters: clustersOf(ranked),
    widelyShared: [...widelyShared]
      .filter(([, count]) => count >= resolved.minSharedFingerprints)
      .map(([key, count]) => ({
        submissionIds: key.split(",").map((i) => docs[Number(i)]!.id),
        sharedFingerprints: count,
      }))
      .sort((x, y) => y.sharedFingerprints - x.sharedFingerprints),
    unscorable,
  };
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
): ReferenceReport {
  const resolved = resolve(options);
  const ignored = boilerplateHashes(resolved);
  const refs = prepareAll(references, resolved, ignored);
  const subs = prepareAll(submissions, resolved, ignored);
  const holders = new Map<number, number[]>();
  refs.prepared.forEach((ref, index) => {
    for (const hash of ref.hashes) {
      (holders.get(hash) ?? holders.set(hash, []).get(hash)!).push(index);
    }
  });

  const matches = subs.prepared.map((doc): ReferenceMatch => {
    const sharedByRef = new Map<number, number>();
    for (const hash of doc.hashes) {
      for (const index of holders.get(hash) ?? []) {
        sharedByRef.set(index, (sharedByRef.get(index) ?? 0) + 1);
      }
    }
    let best: { index: number; scores: PairScores } | undefined;
    for (const [index, shared] of sharedByRef) {
      const s = scores(doc.hashes.size, refs.prepared[index]!.hashes.size, shared);
      if (best === undefined || byScoreThenJaccard(s, best.scores) < 0) best = { index, scores: s };
    }
    if (best === undefined) return { submissionId: doc.id, best: null, score: 0, flagged: false };
    const ref = refs.prepared[best.index]!;
    return {
      submissionId: doc.id,
      best: { a: doc.id, b: ref.id, ...best.scores, ...regionsOf(doc, ref, resolved) },
      score: pairScore(best.scores),
      flagged: isFlagged(best.scores, resolved),
    };
  });
  return {
    matches: matches.sort((x, y) => y.score - x.score),
    unscorable: [...subs.unscorable, ...refs.unscorable],
  };
}
