// Problems of a contest that has not started are hidden: out of the public catalogue, its
// detail, run, submit, stars, notes, study plans, lessons and the problem of the day, until
// the contest starts. Once it starts they are public for good.
import { fail } from "@tensordojo/shared";
import { and, eq, exists, gt, lte, not, notExists, sql, type SQL } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import type { Db } from "../db/index.js";
import { contest, contestProblem, problem } from "../db/schema/index.js";
import type { AppEnv } from "../env.js";

/** Live contests holding the outer query's `problem` row that also meet `when`. */
function liveContestsOfProblem(db: Db, when: SQL) {
  return db
    .select({ one: sql`1` })
    .from(contestProblem)
    .innerJoin(contest, eq(contest.id, contestProblem.contestId))
    .where(and(eq(contestProblem.problemId, problem.id), eq(contest.isArchived, false), when));
}

/**
 * SQL true when the outer query's `problem` row is hidden at `now`: it is in a live contest
 * still to start, and in no live contest that has started. Once any contest holding a problem
 * has started, the problem is public for good.
 */
function hiddenByContest(db: Db, now: Date): SQL {
  return and(
    exists(liveContestsOfProblem(db, gt(contest.startsAt, now))),
    notExists(liveContestsOfProblem(db, lte(contest.startsAt, now))),
  )!;
}

/** SQL true when the outer query's `problem` row is not hidden by a contest at `now`. */
export function notHiddenByContest(db: Db, now: Date): SQL {
  return not(hiddenByContest(db, now));
}

/**
 * SQL true when the outer query's `problem` row belongs to a live contest that has not ended at
 * `now`. Until then its tests stay on our side and every run of it goes to the judge.
 */
export function inUnfinishedContest(db: Db, now: Date): SQL {
  return exists(liveContestsOfProblem(db, gt(contest.endsAt, now)));
}

/** True when the problem with `slug` is hidden by a contest at `now`. */
export async function isHiddenByContest(db: Db, slug: string, now: Date): Promise<boolean> {
  const [row] = await db
    .select({ id: problem.id })
    .from(problem)
    .where(and(eq(problem.slug, slug), hiddenByContest(db, now)));
  return row !== undefined;
}

/** Answers 404, as for a problem that does not exist, for a hidden problem's `:slug` routes. */
export const hideUpcomingContestProblems = createMiddleware<AppEnv>(async (c, next) => {
  const slug = c.req.param("slug");
  if (slug !== undefined && (await isHiddenByContest(c.get("db"), slug, c.get("clock")()))) {
    return fail("Problem not found", "NOT_FOUND", 404);
  }
  await next();
});
