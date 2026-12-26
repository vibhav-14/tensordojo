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

// Integrity events (rated contests only): what the contest view logs about focus, fullscreen
// and blocked input, for people to review. The API works out when each event happened from its
// own clock; the client's clock is kept for context but never trusted.

export const INTEGRITY_EVENT_TYPES = [
  "fullscreen_enter",
  "fullscreen_exit",
  "fullscreen_unavailable",
  "visibility_hidden",
  "visibility_visible",
  "window_blur",
  "window_focus",
  "paste_blocked",
  "drop_blocked",
  "page_left",
  "contest_left",
] as const;

export type IntegrityEventType = (typeof INTEGRITY_EVENT_TYPES)[number];

/** A few small facts about an event; the API accepts only the ones its type has. */
export interface IntegrityEventMeta {
  /** fullscreen_unavailable: why. */
  reason?: "unsupported" | "refused";
  /** visibility_visible and window_focus: how long the tab was hidden or the window unfocused. */
  awayMs?: number;
  /** paste_blocked: how long the text was. The text itself is never sent. */
  chars?: number;
  /** paste_blocked and drop_blocked: the text is part of the contest's own problems. */
  fromProblem?: boolean;
  /** drop_blocked: how many files, 0 for text. */
  files?: number;
}

export interface IntegrityEventInput {
  /** Its place in the session, counting from 0. */
  seq: number;
  type: IntegrityEventType;
  /** When the client saw it, ISO 8601 from the client's clock. */
  clientTs: string;
  meta?: IntegrityEventMeta;
}

/** The most events one POST /api/contests/:slug/integrity-events may carry. */
export const MAX_INTEGRITY_EVENTS_PER_BATCH = 50;

/** POST /api/contests/:slug/integrity-events body. */
export interface IntegrityEventBatchDto {
  /**
   * One per monitored page session. With an event's `seq` it identifies the event, so a batch
   * sent again after a lost response is stored once.
   */
  sessionId: string;
  /**
   * The account being monitored. The API refuses a batch from another account's session: someone
   * else may have signed in from another tab since.
   */
  userId: string;
  /** When the client sent this batch, ISO 8601 from the same clock as `clientTs`. */
  sentAt: string;
  events: IntegrityEventInput[];
}

/** POST /api/contests/:slug/integrity-events response. */
export interface IntegrityEventsStoredDto {
  /** New events stored; ones already stored, or over the entrant's cap, are not counted. */
  stored: number;
}
