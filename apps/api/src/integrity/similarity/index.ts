// The similarity engine's public surface: pure functions, no database or HTTP.
export {
  COMMON_FINGERPRINT_MIN_SUBMISSIONS,
  DEFAULT_OPTIONS,
  type LineRange,
  type MatchedRegion,
  type PairEvidence,
  type PairScores,
  type ReferenceMatch,
  type SimilarityOptions,
  type SourceFile,
  type Submission,
  comparePair,
  compareWithReferences,
  findSimilarPairs,
  pairScore,
} from "./similarity.js";
export { tokenizeCpp } from "./cpp-tokenizer.js";
export { tokenizePython } from "./python-tokenizer.js";
export type { Language, Token, TokenizeOptions } from "./tokens.js";
