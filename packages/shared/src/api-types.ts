// HTTP DTOs between apps/api and apps/web. The API builds every response through an explicit
// mapper to these shapes, so a column added to a table never reaches clients by accident.
// Invariant: expected outputs, hidden test cases and reference solutions never appear here,
// except as the null/hidden placeholders documented on CaseResultDto.

export type Difficulty = "easy" | "medium" | "hard";

export type SubmissionVerdict =
  | "accepted"
  | "wrong_answer"
  | "runtime_error"
  | "time_limit_exceeded"
  | "memory_limit_exceeded"
  | "compile_error"
  | "internal_error";

/** GET /api/tags item; problemCount counts non-archived problems only. */
export interface TagDto {
  slug: string;
  name: string;
  problemCount: number;
}

/** One row of the problem list; `solved` is always false for an anonymous caller. */
export interface ProblemSummaryDto {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: TagDto["slug"][];
  isPremium: boolean;
  solved: boolean;
}

/** GET /api/problems query string. `status` needs a signed-in user and is ignored otherwise. */
export interface ProblemListQuery {
  page?: number;
  pageSize?: number;
  difficulty?: Difficulty;
  tag?: string;
  q?: string;
  status?: "solved" | "unsolved";
}

/**
 * GET /api/problems response. `counts` covers the current filters except `difficulty`, so a
 * client can show how many problems each difficulty option would give; `solved` is the
 * caller's solved count within that same set (0 when anonymous).
 */
export interface ProblemListDto {
  items: ProblemSummaryDto[];
  page: number;
  pageSize: number;
  total: number;
  counts: { easy: number; medium: number; hard: number; solved: number };
}

export interface FunctionParameterDto {
  name: string;
  type: string;
  description: string;
  example: string;
}

/** A public test case: inputs only, never the expected output. `id` is the content case key. */
export interface PublicTestCaseDto {
  id: string;
  name: string;
  inputs: Record<string, unknown>;
}

/** GET /api/problems/:slug. prevSlug/nextSlug follow the unfiltered list order. */
export interface ProblemDetailDto {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: TagDto[];
  isPremium: boolean;
  statementMd: string;
  starterCode: string;
  /** Kebab-case key of the front-end visualisation for this problem, or null when it has none. */
  visualizationKey: string | null;
  functionName: string;
  parameters: FunctionParameterDto[];
  returns: { type: string; description: string };
  publicTestCases: PublicTestCaseDto[];
  related: { slug: string; title: string; difficulty: Difficulty }[];
  solved: boolean;
  prevSlug: string | null;
  nextSlug: string | null;
}

/** POST run body. Omit `testCases` to run the problem's public cases. */
export interface RunRequestDto {
  code: string;
  testCases?: { id?: string; inputs: Record<string, unknown> }[];
}

/**
 * One case of a run or submit result. For a hidden case in a submit result, `inputs`,
 * `actual` and `expected` are null and `hidden` is true, so hidden data never leaves the API.
 */
export interface CaseResultDto {
  id: string;
  name: string;
  status: "passed" | "failed" | "error" | "not_run";
  inputs: Record<string, unknown> | null;
  actual: unknown;
  expected: unknown;
  stdout: string;
  error: string | null;
  runtimeMs: number;
  hidden: boolean;
}

export interface RunResultDto {
  verdict: SubmissionVerdict;
  passed: number;
  total: number;
  runtimeMs: number;
  cases: CaseResultDto[];
  stderr: string;
}

export interface SubmitRequestDto {
  code: string;
}

export interface SubmitResultDto extends RunResultDto {
  submissionId: string;
  firstSolve: boolean;
}

export interface SubmissionSummaryDto {
  id: string;
  verdict: SubmissionVerdict;
  passed: number;
  total: number;
  runtimeMs: number;
  createdAt: string;
}
