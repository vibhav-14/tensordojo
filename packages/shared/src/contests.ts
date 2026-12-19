// Tensor Competes: contests, registration and the ICPC scoreboard. Times are ISO 8601 strings
// from the server's clock; clients count down from `serverTime`, never from their own clock.

export type ContestFormat = "icpc";

/** Where a contest is relative to the server's clock: before, inside or after its window. */
export type ContestStatus = "upcoming" | "running" | "ended";

/** A contest in GET /api/contests. */
export interface ContestSummaryDto {
  slug: string;
  title: string;
  format: ContestFormat;
  rated: boolean;
  startsAt: string;
  endsAt: string;
  status: ContestStatus;
  problemCount: number;
  registrantCount: number;
  /** Whether the signed-in caller is registered; false when anonymous. */
  registered: boolean;
}

/** GET /api/contests: upcoming (soonest first), running (ending soonest first), past (latest first). */
export interface ContestListDto {
  serverTime: string;
  upcoming: ContestSummaryDto[];
  running: ContestSummaryDto[];
  past: ContestSummaryDto[];
}

/** The caller's progress on one contest problem: an accepted attempt, only others, or none. */
export type ContestProblemViewerStatus = "solved" | "attempted" | "none";

export interface ContestProblemDto {
  /** A to Z. */
  label: string;
  /** Null until the contest starts: a title before then gives the problem away. */
  title: string | null;
  points: number | null;
  /** The problem's slug, to open it; null until the contest starts. */
  slug: string | null;
  /** Entrants with an accepted attempt during the contest. */
  solvedCount: number;
  viewerStatus: ContestProblemViewerStatus;
}

/** POST /api/contests/:slug/register response, and the caller's registration on a contest. */
export interface ContestRegistrationDto {
  registeredAt: string;
}

/** GET /api/contests/:slug. */
export interface ContestDetailDto extends ContestSummaryDto {
  summaryMd: string;
  serverTime: string;
  registration: ContestRegistrationDto | null;
  /** In contest order. Before the start only labels and points are filled in. */
  problems: ContestProblemDto[];
}

/** One entrant's result on one problem. */
export interface ScoreboardCellDto {
  label: string;
  /** Attempts that count: up to and including the first accepted one, compile errors excluded. */
  attempts: number;
  solved: boolean;
  /** Whole minutes from the start to the first accepted attempt; null when unsolved. */
  minutes: number | null;
}

export interface ScoreboardRowDto {
  /** Standard competition ranking: entrants equal on solved and penalty share a rank. */
  rank: number;
  /** Entrants appear by username only; registering needs one. */
  username: string;
  solved: number;
  /** Penalty minutes: for each solved problem, its minutes plus 20 per earlier wrong attempt. */
  penalty: number;
  /** One per contest problem, in contest order. */
  cells: ScoreboardCellDto[];
}

/** GET /api/contests/:slug/scoreboard: entrants with at least one attempt, best first. */
export interface ContestScoreboardDto {
  labels: string[];
  rows: ScoreboardRowDto[];
}
