// Winnowing (Schleimer, Wilkerson and Aiken, SIGMOD 2003), written from the idea.
//
// Hash every run of k consecutive tokens (a k-gram). Slide a window over w consecutive
// k-gram hashes and keep the smallest hash in each window (the rightmost one on a tie),
// recording each kept position once. Two files that share a run of at least w + k - 1 tokens
// are guaranteed to share a kept hash; runs shorter than k tokens are never seen.
//
// Identifier placeholders are renumbered inside each k-gram, by first use within it. So a
// k-gram matches on the shape of its names (`$0 = $0 + $1`), not on their file-wide numbers,
// which shift when functions are reordered.
import { PLACEHOLDER_PREFIX, type Token, isPlaceholder } from "./tokens.js";

export interface WinnowParameters {
  /** Tokens per k-gram, the shortest run that can match. */
  k: number;
  /** k-grams per window; any shared run of w + k - 1 tokens is guaranteed to be found. */
  w: number;
}

export interface Fingerprint {
  hash: number;
  /** Index of the k-gram's first token in the token stream. */
  start: number;
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const SECOND_LANE_SEED = 0x9e3779b9;
const SECOND_LANE_PRIME = 0x85ebca6b;
/** The second 32-bit lane contributes its top 21 bits, keeping the hash a safe integer. */
const LOW_BITS = 21;

function stringHash(text: string): number {
  let h = FNV_OFFSET;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), FNV_PRIME);
  return h >>> 0;
}

/**
 * Per token, the hash of its text, or for a placeholder `-(n + 1)` where n is its file-wide
 * number, so k-grams can renumber placeholders without touching strings.
 */
function tokenCodes(tokens: readonly Token[]): number[] {
  return tokens.map(({ text }) =>
    isPlaceholder(text) ? -(Number(text.slice(PLACEHOLDER_PREFIX.length)) + 1) : stringHash(text),
  );
}

const localPlaceholderCodes: number[] = [];

/** The code of the n-th distinct placeholder inside a k-gram: the hash of `$n`. */
function localPlaceholderCode(n: number): number {
  return (localPlaceholderCodes[n] ??= stringHash(`${PLACEHOLDER_PREFIX}${n}`));
}

/** The hash of every k-gram, in order; empty when there are fewer than k tokens. */
export function kgramHashes(tokens: readonly Token[], k: number): number[] {
  const codes = tokenCodes(tokens);
  const hashes: number[] = [];
  const local: number[] = [];
  for (let start = 0; start + k <= codes.length; start++) {
    let h1 = FNV_OFFSET;
    let h2 = SECOND_LANE_SEED;
    local.length = 0;
    for (let i = start; i < start + k; i++) {
      let code = codes[i]!;
      if (code < 0) {
        let index = local.indexOf(code);
        if (index === -1) index = local.push(code) - 1;
        code = localPlaceholderCode(index);
      }
      h1 = Math.imul(h1 ^ code, FNV_PRIME);
      h2 = Math.imul(h2 ^ code, SECOND_LANE_PRIME) ^ (h2 >>> 15);
    }
    hashes.push((h1 >>> 0) * 2 ** LOW_BITS + ((h2 >>> 0) >>> (32 - LOW_BITS)));
  }
  return hashes;
}

/** The positions kept by robust winnowing over `hashes` with window `w`, in order. */
export function winnow(hashes: readonly number[], w: number): number[] {
  if (hashes.length === 0) return [];
  const selected: number[] = [];
  const windows = Math.max(1, hashes.length - w + 1);
  for (let start = 0; start < windows; start++) {
    const end = Math.min(start + w, hashes.length);
    let best = start;
    for (let i = start + 1; i < end; i++) if (hashes[i]! <= hashes[best]!) best = i;
    if (selected.at(-1) !== best) selected.push(best);
  }
  return selected;
}

export function fingerprint(tokens: readonly Token[], { k, w }: WinnowParameters): Fingerprint[] {
  const hashes = kgramHashes(tokens, k);
  return winnow(hashes, w).map((start) => ({ hash: hashes[start]!, start }));
}
