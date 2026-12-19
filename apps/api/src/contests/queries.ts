// Database reads and writes for contests. Each query selects only the columns the routes need.
import type { SubmissionVerdict } from "@tensordojo/shared";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import {
  contest,
  contestProblem,
  contestRegistration,
  contestSubmission,
  problem,
  submission,
  user,
} from "../db/schema/index.js";

export interface ContestRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  startsAt: Date;
  endsAt: Date;
  format: "icpc";
  rated: boolean;
}

export interface ListedContestRow extends ContestRow {
  problemCount: number;
  registrantCount: number;
  registered: boolean;
}

const contestColumns = {
  id: contest.id,
  slug: contest.slug,
  title: contest.title,
  summary: contest.summary,
  startsAt: contest.startsAt,
  endsAt: contest.endsAt,
  format: contest.format,
  rated: contest.rated,
};

const notArchived = eq(contest.isArchived, false);

const problemCount = sql<number>`(select count(*) from ${contestProblem} where ${contestProblem.contestId} = ${contest.id})`;
const registrantCount = sql<number>`(select count(*) from ${contestRegistration} where ${contestRegistration.contestId} = ${contest.id})`;

function registeredBy(userId: string | null) {
  if (userId === null) return sql<boolean>`false`;
  return sql<boolean>`exists (select 1 from ${contestRegistration} where ${contestRegistration.contestId} = ${contest.id} and ${contestRegistration.userId} = ${userId})`;
}

/** Every live contest with its problem and registrant counts, by start time. */
export async function listContests(db: Db, viewerId: string | null): Promise<ListedContestRow[]> {
  return db
    .select({
      ...contestColumns,
      problemCount: problemCount.mapWith(Number),
      registrantCount: registrantCount.mapWith(Number),
      registered: registeredBy(viewerId),
    })
    .from(contest)
    .where(notArchived)
    .orderBy(asc(contest.startsAt), asc(contest.slug));
}

/** A live contest with its counts, or null when there is none. */
export async function findContest(
  db: Db,
  slug: string,
  viewerId: string | null = null,
): Promise<ListedContestRow | null> {
  const [row] = await db
    .select({
      ...contestColumns,
      problemCount: problemCount.mapWith(Number),
      registrantCount: registrantCount.mapWith(Number),
      registered: registeredBy(viewerId),
    })
    .from(contest)
    .where(and(eq(contest.slug, slug), notArchived));
  return row ?? null;
}

export interface ContestProblemRow {
  label: string;
  points: number | null;
  problemId: string;
  slug: string;
  title: string;
}

/** The contest's problems in contest order. */
export async function listContestProblems(db: Db, contestId: string): Promise<ContestProblemRow[]> {
  return db
    .select({
      label: contestProblem.label,
      points: contestProblem.points,
      problemId: contestProblem.problemId,
      slug: problem.slug,
      title: problem.title,
    })
    .from(contestProblem)
    .innerJoin(problem, eq(problem.id, contestProblem.problemId))
    .where(eq(contestProblem.contestId, contestId))
    .orderBy(asc(contestProblem.position));
}

/** When `userId` registered for the contest, or null when they have not. */
export async function findRegistration(
  db: Db,
  contestId: string,
  userId: string,
): Promise<Date | null> {
  const [row] = await db
    .select({ registeredAt: contestRegistration.registeredAt })
    .from(contestRegistration)
    .where(
      and(eq(contestRegistration.contestId, contestId), eq(contestRegistration.userId, userId)),
    );
  return row?.registeredAt ?? null;
}

/** Registers `userId` at `at` unless already registered; returns when they registered. */
export async function register(db: Db, contestId: string, userId: string, at: Date): Promise<Date> {
  await db
    .insert(contestRegistration)
    .values({ contestId, userId, registeredAt: at })
    .onConflictDoNothing();
  return (await findRegistration(db, contestId, userId))!;
}

/** Tags a stored submission as an attempt in the contest, made at `submittedAt`. */
export async function recordContestAttempt(
  db: Db,
  attempt: { submissionId: string; contestId: string; submittedAt: Date },
): Promise<void> {
  await db.insert(contestSubmission).values(attempt);
}

export interface ContestAttemptRow {
  userId: string;
  problemId: string;
  verdict: SubmissionVerdict;
  submittedAt: Date;
}

/** Every attempt made in the contest, oldest first. */
export async function listContestAttempts(db: Db, contestId: string): Promise<ContestAttemptRow[]> {
  return db
    .select({
      userId: submission.userId,
      problemId: submission.problemId,
      verdict: submission.verdict,
      submittedAt: contestSubmission.submittedAt,
    })
    .from(contestSubmission)
    .innerJoin(submission, eq(submission.id, contestSubmission.submissionId))
    .where(eq(contestSubmission.contestId, contestId))
    .orderBy(asc(contestSubmission.submittedAt), asc(submission.createdAt));
}

export interface EntrantRow {
  userId: string;
  username: string;
}

/**
 * Everyone registered for the contest, by username. Registering needs a username, so the
 * filter only drops a registration whose username is gone; real names are never read.
 */
export async function listEntrants(db: Db, contestId: string): Promise<EntrantRow[]> {
  return db
    .select({ userId: user.id, username: sql<string>`${user.username}` })
    .from(contestRegistration)
    .innerJoin(user, eq(user.id, contestRegistration.userId))
    .where(and(eq(contestRegistration.contestId, contestId), isNotNull(user.username)));
}

/** Who stored a submission, or null when there is no such submission. */
export async function findSubmissionOwner(db: Db, submissionId: string): Promise<string | null> {
  const [row] = await db
    .select({ userId: submission.userId })
    .from(submission)
    .where(eq(submission.id, submissionId));
  return row?.userId ?? null;
}
