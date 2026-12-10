// ICPC-style standings, as a pure function of a contest's attempts: no database, no clock.
//
// Rules: rank by problems solved (more first), then by penalty (less first). A solved
// problem's penalty is the whole minutes from the start to its first accepted attempt, plus
// WRONG_ATTEMPT_PENALTY_MINUTES for every wrong attempt before that. Compile errors (and judge
// failures) are not wrong attempts, attempts after the first accepted one are ignored, and
// wrong attempts on a problem never solved cost nothing.
import type { ScoreboardCellDto, SubmissionVerdict } from "@tensordojo/shared";

export const WRONG_ATTEMPT_PENALTY_MINUTES = 20;
const MINUTE_MS = 60_000;

/** Verdicts that are not the entrant's attempt at the problem, so they never count. */
const UNCOUNTED: ReadonlySet<SubmissionVerdict> = new Set(["compile_error", "internal_error"]);

export interface IcpcAttempt {
  userId: string;
  label: string;
  verdict: SubmissionVerdict;
  submittedAt: Date;
}

export interface IcpcEntrant {
  userId: string;
  username: string | null;
  name: string;
}

export interface IcpcStanding {
  entrant: IcpcEntrant;
  rank: number;
  solved: number;
  penalty: number;
  /** One per label, in the order given. */
  cells: ScoreboardCellDto[];
}

export interface IcpcInput {
  startsAt: Date;
  /** The contest's problem labels, in contest order. */
  labels: string[];
  /** Entrants by user id; attempts by anyone else are ignored. */
  entrants: ReadonlyMap<string, IcpcEntrant>;
  attempts: IcpcAttempt[];
}

/** Whole minutes from `startsAt` to `at`, rounded down (an accept at 1:59 counts as 1). */
export function minutesSinceStart(startsAt: Date, at: Date): number {
  return Math.max(0, Math.floor((at.getTime() - startsAt.getTime()) / MINUTE_MS));
}

function cellFor(label: string, attempts: IcpcAttempt[], startsAt: Date): ScoreboardCellDto {
  let counted = 0;
  for (const attempt of attempts) {
    if (UNCOUNTED.has(attempt.verdict)) continue;
    counted++;
    if (attempt.verdict === "accepted") {
      return {
        label,
        attempts: counted,
        solved: true,
        minutes: minutesSinceStart(startsAt, attempt.submittedAt),
      };
    }
  }
  return { label, attempts: counted, solved: false, minutes: null };
}

const penaltyOf = (cell: ScoreboardCellDto) =>
  cell.solved ? cell.minutes! + WRONG_ATTEMPT_PENALTY_MINUTES * (cell.attempts - 1) : 0;

const displayName = (e: IcpcEntrant) => e.username ?? e.name;

/**
 * Standings for every entrant with at least one attempt, best first. Entrants equal on solved
 * and penalty share a rank and the next rank skips ("1, 2, 2, 4"); among them the order is by
 * display name, then user id, so it is stable between polls.
 */
export function icpcStandings({ startsAt, labels, entrants, attempts }: IcpcInput): IcpcStanding[] {
  const known = new Set(labels);
  const byUser = new Map<string, Map<string, IcpcAttempt[]>>();
  for (const attempt of attempts) {
    if (!entrants.has(attempt.userId) || !known.has(attempt.label)) continue;
    let byLabel = byUser.get(attempt.userId);
    if (!byLabel) byUser.set(attempt.userId, (byLabel = new Map()));
    const list = byLabel.get(attempt.label) ?? [];
    list.push(attempt);
    byLabel.set(attempt.label, list);
  }

  const standings = [...byUser].map(([userId, byLabel]) => {
    const cells = labels.map((label) => {
      const list = [...(byLabel.get(label) ?? [])].sort(
        (a, b) => a.submittedAt.getTime() - b.submittedAt.getTime(),
      );
      return cellFor(label, list, startsAt);
    });
    return {
      entrant: entrants.get(userId)!,
      rank: 0,
      solved: cells.filter((c) => c.solved).length,
      penalty: cells.reduce((sum, c) => sum + penaltyOf(c), 0),
      cells,
    };
  });

  standings.sort(
    (a, b) =>
      b.solved - a.solved ||
      a.penalty - b.penalty ||
      compareText(displayName(a.entrant), displayName(b.entrant)) ||
      compareText(a.entrant.userId, b.entrant.userId),
  );
  standings.forEach((s, i) => {
    const previous = standings[i - 1];
    const tied = previous && previous.solved === s.solved && previous.penalty === s.penalty;
    s.rank = tied ? previous.rank : i + 1;
  });
  return standings;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
