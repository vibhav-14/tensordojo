// Read and write queries for profiles, stats and the leaderboard. Each query selects only the
// columns its DTO needs; mappers.ts turns the rows into DTOs field by field, so email, user
// ids, plans and submission code never reach a response from here.
//
// Every day is a UTC calendar day: `created_at at time zone 'UTC'` turns a timestamptz into
// UTC wall time whatever the session's TimeZone is, and its ::date is that day. UTC has no
// daylight saving, so a day is always 24 hours and day arithmetic is plain date - integer.
import type { Difficulty } from "@tensordojo/shared";
import { and, asc, count, desc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { problem, solved, submission, user } from "../db/schema/index.js";

const MS_PER_DAY = 86_400_000;

const notArchived = eq(problem.isArchived, false);
const utcDay = sql`(${submission.createdAt} at time zone 'UTC')::date`;

/** The UTC calendar day of `at` as YYYY-MM-DD. */
export function utcDate(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/** Midnight UTC at the start of the day `daysBack` days before `now`'s UTC day. */
export function startOfUtcDay(now: Date, daysBack = 0): Date {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(midnight - daysBack * MS_PER_DAY);
}

export interface DifficultyCountRow {
  difficulty: Difficulty;
  count: number;
}

/** Distinct non-archived problems the user has solved, per difficulty. */
export function solvedByDifficulty(db: Db, userId: string): Promise<DifficultyCountRow[]> {
  return db
    .select({ difficulty: problem.difficulty, count: count() })
    .from(solved)
    .innerJoin(problem, eq(problem.id, solved.problemId))
    .where(and(eq(solved.userId, userId), notArchived))
    .groupBy(problem.difficulty);
}

/** Non-archived problems per difficulty: what there is to solve. */
export function availableByDifficulty(db: Db): Promise<DifficultyCountRow[]> {
  return db
    .select({ difficulty: problem.difficulty, count: count() })
    .from(problem)
    .where(notArchived)
    .groupBy(problem.difficulty);
}

export interface SubmissionTotalsRow {
  submissions: number;
  accepted: number;
}

/** Every submission row of the user, and how many of them were accepted. */
export async function submissionTotals(db: Db, userId: string): Promise<SubmissionTotalsRow> {
  const [row] = await db
    .select({
      submissions: count(),
      accepted: sql<number>`count(*) filter (where ${submission.verdict} = 'accepted')`.mapWith(
        Number,
      ),
    })
    .from(submission)
    .where(eq(submission.userId, userId));
  return row ?? { submissions: 0, accepted: 0 };
}

export interface StreakRow {
  current: number;
  longest: number;
}

/**
 * Streaks over UTC days with at least one accepted submission. Consecutive days form a run
 * (gaps and islands: day minus its row number is constant within a run). `longest` is the
 * longest run ever; `current` is the run ending today or yesterday, because a streak is not
 * broken until a whole UTC day passes without an accepted submission.
 */
export async function streaks(db: Db, userId: string, now: Date): Promise<StreakRow> {
  const yesterday = utcDate(startOfUtcDay(now, 1));
  const days = db
    .selectDistinct({ day: sql<string>`${utcDay}`.as("day") })
    .from(submission)
    .where(and(eq(submission.userId, userId), eq(submission.verdict, "accepted")))
    .as("days");
  const numbered = db
    .select({
      day: days.day,
      run: sql`${days.day} - (row_number() over (order by ${days.day}))::int`.as("run"),
    })
    .from(days)
    .as("numbered");
  const runs = db
    .select({
      lastDay: sql`max(${numbered.day})`.as("last_day"),
      length: sql`count(*)`.as("length"),
    })
    .from(numbered)
    .groupBy(numbered.run)
    .as("runs");
  // Runs never touch, so at most one can end today or yesterday.
  const [row] = await db
    .select({
      current:
        sql<number>`coalesce(max(${runs.length}) filter (where ${runs.lastDay} >= ${yesterday}::date), 0)`.mapWith(
          Number,
        ),
      longest: sql<number>`coalesce(max(${runs.length}), 0)`.mapWith(Number),
    })
    .from(runs);
  return row ?? { current: 0, longest: 0 };
}

export interface ActivityRow {
  date: string;
  submissions: number;
  accepted: number;
}

/** Submissions per UTC day over the `days` days ending today, ascending; empty days omitted. */
export function activity(db: Db, userId: string, now: Date, days: number): Promise<ActivityRow[]> {
  return db
    .select({
      date: sql<string>`to_char(${utcDay}, 'YYYY-MM-DD')`,
      submissions: count(),
      accepted: sql<number>`count(*) filter (where ${submission.verdict} = 'accepted')`.mapWith(
        Number,
      ),
    })
    .from(submission)
    .where(
      and(eq(submission.userId, userId), gte(submission.createdAt, startOfUtcDay(now, days - 1))),
    )
    .groupBy(utcDay)
    .orderBy(asc(utcDay));
}

export interface RecentSolveRow {
  slug: string;
  title: string;
  difficulty: Difficulty;
  solvedAt: Date;
}

/** The user's most recent first solves of non-archived problems, newest first. */
export function recentSolves(db: Db, userId: string, limit: number): Promise<RecentSolveRow[]> {
  return db
    .select({
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty,
      solvedAt: solved.firstSolvedAt,
    })
    .from(solved)
    .innerJoin(problem, eq(problem.id, solved.problemId))
    .where(and(eq(solved.userId, userId), notArchived))
    .orderBy(desc(solved.firstSolvedAt), asc(problem.slug))
    .limit(limit);
}

export interface PublicUserRow {
  id: string;
  username: string;
  name: string;
  createdAt: Date;
}

/** The user who chose exactly `username`, or null. The id is for further queries only. */
export async function findPublicUser(db: Db, username: string): Promise<PublicUserRow | null> {
  const [row] = await db
    .select({ id: user.id, username: user.username, name: user.name, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.username, username));
  if (!row?.username) return null;
  return { id: row.id, username: row.username, name: row.name, createdAt: row.createdAt };
}

/** The user's current username (null when none is set). */
export async function currentUsername(db: Db, userId: string): Promise<string | null> {
  const [row] = await db.select({ username: user.username }).from(user).where(eq(user.id, userId));
  return row?.username ?? null;
}

// Postgres' SQLSTATE for a unique constraint violation.
const UNIQUE_VIOLATION = "23505";

/**
 * True when `error`, or the driver error Drizzle wraps in `cause`, is a unique violation. The
 * username update writes no other unique column, so that can only be the username.
 */
function isUniqueViolation(error: unknown): boolean {
  let e = error;
  while (typeof e === "object" && e !== null) {
    const { code, cause } = e as { code?: unknown; cause?: unknown };
    if (code === UNIQUE_VIOLATION) return true;
    e = cause;
  }
  return false;
}

/**
 * Changes the user's username from `expected` (what the request saw; null for none) to
 * `username`. The unique constraint decides who gets a name, so of two people claiming it at
 * once the loser gets "taken". The update only applies while the name is still `expected`, so
 * of two requests from the same user racing each other only one applies; the other gets
 * "stale". The old name is free for anyone the moment this commits (no hold period). A name set
 * less than `cooldownMs` before `now` cannot change yet: the answer is then when it can.
 */
export async function setUsername(
  db: Db,
  userId: string,
  username: string,
  expected: string | null,
  { now, cooldownMs }: { now: Date; cooldownMs: number },
): Promise<"ok" | "taken" | "stale" | { changeableAt: Date }> {
  const lastChangeOver = or(
    isNull(user.usernameChangedAt),
    lte(user.usernameChangedAt, new Date(now.getTime() - cooldownMs)),
  );
  try {
    const updated = await db
      .update(user)
      .set({ username, usernameChangedAt: now })
      .where(
        and(
          eq(user.id, userId),
          sql`${user.username} is not distinct from ${expected}`,
          lastChangeOver,
        ),
      )
      .returning({ id: user.id });
    if (updated.length > 0) return "ok";
    const [current] = await db
      .select({ changedAt: user.usernameChangedAt })
      .from(user)
      .where(eq(user.id, userId));
    const changeableAt = (current?.changedAt?.getTime() ?? -Infinity) + cooldownMs;
    return changeableAt > now.getTime() ? { changeableAt: new Date(changeableAt) } : "stale";
  } catch (error) {
    if (isUniqueViolation(error)) return "taken";
    throw error;
  }
}

export interface LeaderboardRow {
  rank: number;
  username: string;
  name: string;
  solved: number;
  lastSolvedAt: Date;
}

/**
 * Users with a username and at least one verified solve of a non-archived problem (a practice
 * solve is only the browser's word, so it does not count here), ranked by solved count
 * (more first), then by when they reached that count (the latest first solve; earlier first).
 * Standard competition ranking ("1, 2, 2, 4"): users equal on both share a rank and the next
 * rank skips. Username only orders users who share a rank, so pages are stable.
 */
function rankedUsers(db: Db) {
  const solvedCount = count();
  const lastSolvedAt = sql`max(${solved.verifiedAt})`;
  return db
    .select({
      id: user.id,
      username: sql<string>`${user.username}`.as("username"),
      name: user.name,
      solved: solvedCount.as("solved"),
      lastSolvedAt: lastSolvedAt.mapWith(solved.verifiedAt).as("last_solved_at"),
      rank: sql<number>`rank() over (order by ${solvedCount} desc, ${lastSolvedAt} asc)`
        .mapWith(Number)
        .as("rank"),
    })
    .from(user)
    .innerJoin(solved, and(eq(solved.userId, user.id), isNotNull(solved.verifiedAt)))
    .innerJoin(problem, and(eq(problem.id, solved.problemId), notArchived))
    .where(isNotNull(user.username))
    .groupBy(user.id)
    .as("ranked");
}

const leaderboardColumns = (ranked: ReturnType<typeof rankedUsers>) => ({
  rank: ranked.rank,
  username: ranked.username,
  name: ranked.name,
  solved: ranked.solved,
  lastSolvedAt: ranked.lastSolvedAt,
});

/**
 * One page of the leaderboard, the number of ranked users, and the viewer's own row. The page
 * carries the total as a window count, so ranking runs once for the page and once more only
 * for a signed-in viewer (or to count when a page past the end comes back empty).
 */
export async function leaderboard(
  db: Db,
  { page, pageSize, viewerId }: { page: number; pageSize: number; viewerId: string | null },
): Promise<{ rows: LeaderboardRow[]; total: number; viewer: LeaderboardRow | null }> {
  const ranked = rankedUsers(db);
  const [pageRows, viewerRows] = await Promise.all([
    db
      .select({
        ...leaderboardColumns(ranked),
        total: sql<number>`count(*) over ()`.mapWith(Number),
      })
      .from(ranked)
      .orderBy(asc(ranked.rank), sql`${ranked.username} collate "C" asc`)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    viewerId === null
      ? Promise.resolve([])
      : db.select(leaderboardColumns(ranked)).from(ranked).where(eq(ranked.id, viewerId)),
  ]);
  let total = pageRows[0]?.total ?? 0;
  if (pageRows.length === 0 && page > 1) {
    const [row] = await db.select({ total: count() }).from(ranked);
    total = row?.total ?? 0;
  }
  const rows = pageRows.map((r) => ({
    rank: r.rank,
    username: r.username,
    name: r.name,
    solved: r.solved,
    lastSolvedAt: r.lastSolvedAt,
  }));
  return { rows, total, viewer: viewerRows[0] ?? null };
}
