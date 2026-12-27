// HTTP DTOs between apps/api and apps/web. The API builds every response through an explicit
// mapper to these shapes, so a column added to a table never reaches clients by accident.
// Invariant: expected outputs, hidden test cases and reference solutions appear only in
// PracticeTestsDto, which the API refuses for a problem of a contest that has not ended.
// Elsewhere they are the null/hidden placeholders documented on CaseResultDto.

import type { JsonValue } from "./judge.js";

export type Difficulty = "easy" | "medium" | "hard";

/**
 * A function problem asks for one Python function, called with JSON inputs; a program problem
 * asks for a whole program that reads stdin and writes stdout.
 */
export type ProblemKind = "function" | "program";

/** A language a program problem can be solved in. Function problems are always Python. */
export type ProgrammingLanguage = "python" | "cpp";

/** How a program's stdout is compared with the expected output (see JudgeChecker). */
export type OutputChecker = "exact" | "tokens" | "float";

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

/** GET /api/companies item: a company whose published work listed problems are built from. */
export interface CompanyDto {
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
  /** A company's name, exactly as GET /api/companies gives it. */
  company?: string;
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

/**
 * A public test case: inputs only, never the expected output. `id` is the content case key.
 * For a program problem `inputs` is `{ stdin: string }`.
 */
export interface PublicTestCaseDto {
  id: string;
  name: string;
  inputs: Record<string, unknown>;
}

/**
 * A symbol explained where it is used, on a lesson or a problem: how to read it aloud, what
 * it means and a worked example (LaTeX, or null when the entry has none).
 */
export interface NotationNoteDto {
  slug: string;
  symbolLatex: string;
  reading: string;
  meaning: string;
  exampleLatex: string | null;
}

/** What every problem detail carries, whatever its kind. */
interface ProblemDetailBase {
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: TagDto[];
  isPremium: boolean;
  statementMd: string;
  /** Kebab-case key of the front-end visualisation for this problem, or null when it has none. */
  visualizationKey: string | null;
  publicTestCases: PublicTestCaseDto[];
  /**
   * Where Run and Submit happen: in the learner's own browser with the tests from
   * GET /api/problems/:slug/tests, or on the judge (program problems, and every problem of a
   * contest that has not ended).
   */
  runsIn: "browser" | "judge";
  related: { slug: string; title: string; difficulty: Difficulty }[];
  /** The symbols the statement uses, in the order the author listed them. */
  notation: NotationNoteDto[];
  solved: boolean;
  prevSlug: string | null;
  nextSlug: string | null;
}

/** A function problem: implement `functionName` in Python. */
export interface FunctionProblemDetailDto extends ProblemDetailBase {
  kind: "function";
  starterCode: string;
  functionName: string;
  parameters: FunctionParameterDto[];
  returns: { type: string; description: string };
}

/** A program problem: a whole program, in any of `languages`, reading stdin and writing stdout. */
export interface ProgramProblemDetailDto extends ProblemDetailBase {
  kind: "program";
  /** In the author's order; the first is the default. */
  languages: ProgrammingLanguage[];
  /** The editor's starting code for each of `languages`. */
  starterCodes: Partial<Record<ProgrammingLanguage, string>>;
  /** Per test: wall time and memory for one run of the program. */
  limits: { timeMs: number; memoryMb: number };
  checker: OutputChecker;
}

/** GET /api/problems/:slug. prevSlug/nextSlug follow the unfiltered list order. */
export type ProblemDetailDto = FunctionProblemDetailDto | ProgramProblemDetailDto;

/**
 * POST run body. Omit `testCases` to run the problem's public cases (custom inputs are for
 * function problems only). `language` must be one the problem offers; it defaults to the
 * problem's first language (`python` for a function problem).
 */
export interface RunRequestDto {
  code: string;
  language?: ProgrammingLanguage;
  testCases?: { id?: string; inputs: Record<string, unknown> }[];
}

/**
 * One case of a run or submit result. For a hidden case in a submit result, `inputs`,
 * `actual` and `expected` are null and `hidden` is true, so hidden data never leaves the API.
 * For a program problem `inputs` is `{ stdin }`, `actual` the program's stdout text,
 * `expected` the expected stdout and `stdout` the program's stderr.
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
  /** One of the problem's languages; defaults to its first. */
  language?: ProgrammingLanguage;
}

export interface SubmitResultDto extends RunResultDto {
  submissionId: string;
  firstSolve: boolean;
}

/**
 * GET /api/problems/:slug/tests: what a browser needs to run a function problem by itself.
 * Public cases come first. Refused (409) for a problem that runs on the judge.
 */
export interface PracticeTestsDto {
  functionName: string;
  /** Answers the learner's own inputs. */
  referenceSolution: string;
  tolerance: { rtol: number; atol: number };
  cases: { id: string; name: string; inputs: JsonValue; expected: JsonValue; isPublic: boolean }[];
}

/** POST /api/problems/:slug/practice: a submission checked in the browser, so not verified. */
export interface PracticeSubmissionRequestDto {
  code: string;
  verdict: SubmissionVerdict;
  /** One entry per case of PracticeTestsDto, in its order. */
  cases: { id: string; status: CaseResultDto["status"]; runtimeMs: number }[];
}

export interface PracticeSubmissionDto {
  submissionId: string;
  firstSolve: boolean;
}

export interface SubmissionSummaryDto {
  id: string;
  language: ProgrammingLanguage;
  verdict: SubmissionVerdict;
  passed: number;
  total: number;
  runtimeMs: number;
  /** Checked by the judge. False for a practice submission, which the browser checked. */
  verified: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Phase B: profiles, stats, leaderboard, stars, notes, problem of the day, study plans.
// Dates are ISO 8601 strings; a `date` is a UTC calendar day (YYYY-MM-DD).
// ---------------------------------------------------------------------------

/** Per-difficulty counts used by GET /api/me/stats and GET /api/profiles/:username. */
export interface DifficultyCounts {
  easy: number;
  medium: number;
  hard: number;
  total: number;
}
/** GET /api/me/stats; also embedded in GET /api/profiles/:username. */
export interface UserStatsDto {
  solved: DifficultyCounts;
  available: DifficultyCounts;
  submissions: number;
  acceptedSubmissions: number;
  currentStreakDays: number;
  longestStreakDays: number;
}
/**
 * GET /api/me/activity item; also embedded in GET /api/profiles/:username.
 * One UTC day with at least one submission; days with none are omitted.
 */
export interface ActivityDayDto {
  date: string;
  submissions: number;
  accepted: number;
}
/** GET /api/profiles/:username recent solve. */
export interface RecentSolveDto {
  slug: string;
  title: string;
  difficulty: Difficulty;
  solvedAt: string;
}
/** GET /api/profiles/:username — only users who chose a username are public. */
export interface PublicProfileDto {
  username: string;
  name: string;
  joinedAt: string;
  stats: UserStatsDto;
  activity: ActivityDayDto[];
  recentSolves: RecentSolveDto[];
}
/** GET /api/leaderboard?page= item. */
export interface LeaderboardEntryDto {
  rank: number;
  username: string;
  name: string;
  solved: number;
  lastSolvedAt: string;
}
/** GET /api/leaderboard?page= response; `viewer` is the signed-in caller's own entry, if ranked. */
export interface LeaderboardDto {
  items: LeaderboardEntryDto[];
  page: number;
  pageSize: number;
  total: number;
  viewer: LeaderboardEntryDto | null;
}
/** PATCH /api/me/username body. */
export interface UsernameUpdateDto {
  username: string;
}
/** PUT/DELETE /api/problems/:slug/star response. */
export interface StarStateDto {
  starred: boolean;
}
/** GET /api/me/stars item. */
export interface StarredProblemDto extends ProblemSummaryDto {
  starredAt: string;
}
/**
 * GET/PUT /api/problems/:slug/note response.
 * content is a Tiptap/ProseMirror JSON document; null when the user has no note yet.
 */
export interface NoteDto {
  slug: string;
  content: unknown | null;
  updatedAt: string | null;
}
/** PUT /api/problems/:slug/note body. */
export interface NoteUpdateDto {
  content: unknown;
}
/** GET /api/potd. */
export interface ProblemOfTheDayDto {
  date: string;
  problem: ProblemSummaryDto;
}
/** GET /api/study-plans item; solvedCount is 0 for an anonymous caller. */
export interface StudyPlanSummaryDto {
  slug: string;
  title: string;
  description: string;
  isPremium: boolean;
  problemCount: number;
  solvedCount: number;
}
/** One section of GET /api/study-plans/:slug. */
export interface StudyPlanSectionDto {
  title: string;
  description: string | null;
  problems: ProblemSummaryDto[];
}
/** GET /api/study-plans/:slug. */
export interface StudyPlanDto extends StudyPlanSummaryDto {
  sections: StudyPlanSectionDto[];
}
/** A study course's half of the study section; used by GET /api/courses and GET /api/roadmaps. */
export type StudySection = "learn" | "build";
/**
 * GET /api/courses item; completedCount is 0 for an anonymous caller. nextLesson is the first
 * lesson in reading order the caller has not completed (the first lesson when anonymous), or
 * null when every lesson is complete or the course has none.
 */
export interface CourseSummaryDto {
  slug: string;
  title: string;
  summary: string;
  section: StudySection;
  moduleCount: number;
  lessonCount: number;
  estimatedMinutes: number;
  completedCount: number;
  nextLesson: LessonRefDto | null;
}
/** One lesson in a module of GET /api/courses/:course. */
export interface LessonSummaryDto {
  slug: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  completed: boolean;
}
/** One module of GET /api/courses/:course. */
export interface CourseModuleDto {
  slug: string;
  title: string;
  summary: string;
  lessons: LessonSummaryDto[];
}
/** GET /api/courses/:course. */
export interface CourseDto extends CourseSummaryDto {
  modules: CourseModuleDto[];
}
/** A link to a lesson, as GET /api/courses/:course/lessons/:lesson and GET /api/labs/:key list them. */
export interface LessonRefDto {
  courseSlug: string;
  slug: string;
  title: string;
}
/** GET /api/labs item. */
export interface LabSummaryDto {
  key: string;
  title: string;
  summary: string;
  category: string;
}
/** GET /api/labs/:key: the summary plus the live lessons that embed the lab. */
export interface LabDetailDto extends LabSummaryDto {
  lessons: LessonRefDto[];
}
export const READING_KINDS = ["book", "paper", "notes", "video"] as const;
export type ReadingKind = (typeof READING_KINDS)[number];
/** Reading levels, easiest first: the order the lesson page and the library group them in. */
export const READING_LEVELS = ["intro", "core", "advanced", "frontier"] as const;
export type ReadingLevel = (typeof READING_LEVELS)[number];
/** A book, paper, course notes or video a lesson recommends for going deeper. */
export interface ReadingDto {
  kind: ReadingKind;
  title: string;
  authors: string[];
  year: number;
  /** The chapter or section, or the venue. */
  where: string;
  /** Null only for a book. */
  url: string | null;
  level: ReadingLevel;
  /** One plain-text sentence on what the reader gets from it. */
  why: string;
}
/** One lesson citing a library reading, with what that lesson says about it. */
export interface LibraryCitationDto {
  moduleSlug: string;
  lessonSlug: string;
  lessonTitle: string;
  where: string;
  level: ReadingLevel;
  why: string;
}
/**
 * One work as a course cites it: merged across the course's lessons by URL (or title and year
 * when it has none), with the citing lessons in course order.
 */
export interface LibraryReadingDto {
  kind: ReadingKind;
  title: string;
  authors: string[];
  year: number;
  url: string | null;
  citations: LibraryCitationDto[];
}
/**
 * GET /api/library item: a course with live lessons that cite readings. A work cited in several
 * courses is listed under each.
 */
export interface LibraryCourseDto {
  slug: string;
  title: string;
  /** The modules (topics) that cite a reading, in course order. */
  modules: { slug: string; title: string }[];
  /** In the order the course first cites them. */
  readings: LibraryReadingDto[];
}
/** GET /api/courses/:course/lessons/:lesson. */
export interface LessonDto {
  courseSlug: string;
  courseTitle: string;
  moduleSlug: string;
  moduleTitle: string;
  slug: string;
  title: string;
  summary: string;
  bodyMd: string;
  estimatedMinutes: number;
  prerequisites: LessonRefDto[];
  problems: ProblemSummaryDto[];
  labs: LabSummaryDto[];
  notation: NotationNoteDto[];
  /** In file order; empty when the lesson lists none. */
  readings: ReadingDto[];
  completed: boolean;
  prev: LessonRefDto | null;
  next: LessonRefDto | null;
}
/** PUT/DELETE /api/courses/:course/lessons/:lesson/progress response. */
export interface LessonProgressDto {
  completed: boolean;
  completedAt: string | null;
}
/** GET /api/roadmaps item; completedCount is 0 for an anonymous caller. */
export interface RoadmapSummaryDto {
  slug: string;
  title: string;
  summary: string;
  section: StudySection | "both";
  lessonCount: number;
  completedCount: number;
}
/** One step of GET /api/roadmaps/:slug. */
export interface RoadmapStepDto {
  title: string;
  description: string;
  lessons: (LessonRefDto & { completed: boolean })[];
}
/** GET /api/roadmaps/:slug. */
export interface RoadmapDto extends RoadmapSummaryDto {
  steps: RoadmapStepDto[];
}
/** A lesson in GET /api/topic-map; id is `course/lesson`. */
export interface TopicMapNodeDto {
  id: string;
  courseSlug: string;
  courseTitle: string;
  slug: string;
  title: string;
  moduleTitle: string;
  completed: boolean;
}
/** GET /api/topic-map; each edge goes from a prerequisite (`from`) to the lesson that needs it (`to`). */
export interface TopicMapDto {
  nodes: TopicMapNodeDto[];
  edges: { from: string; to: string }[];
}
