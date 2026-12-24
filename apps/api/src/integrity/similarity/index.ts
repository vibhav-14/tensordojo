// The similarity engine's public surface: pure functions, no database or HTTP.
export {
  DEFAULT_OPTIONS,
  type FlaggedPair,
  LIMITS,
  type LineRange,
  type MatchedRegion,
  type PairEvidence,
  type PairScores,
  type ReferenceMatch,
  type ReferenceReport,
  type RegionEvidence,
  type SimilarityOptions,
  type SimilarityReport,
  type SourceFile,
  type Submission,
  type Unscorable,
  type UnscorableReason,
  UnscorableSubmissionError,
  WIDELY_SHARED_MIN_AUTHORS,
  type WidelySharedGroup,
  comparePair,
  compareWithReferences,
  findSimilarPairs,
  pairScore,
} from "./similarity.js";
export { tokenizeCpp } from "./cpp-tokenizer.js";
export { tokenizePython } from "./python-tokenizer.js";
export type { Language, Token, TokenizeOptions } from "./tokens.js";
