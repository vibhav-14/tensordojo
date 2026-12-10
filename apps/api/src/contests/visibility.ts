// Problems of a contest that has not started are hidden: out of the public catalogue, its
// detail, run and submit, until the contest starts. Once it starts they are public again.
import { fail } from "@tensordojo/shared";
import { and, eq, gt, notExists, sql, type SQL } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import type { Db } from "../db/index.js";
import { contest, contestProblem, problem } from "../db/schema/index.js";
import type { AppEnv } from "../env.js";

/** Live contests holding the outer query's problem that start after `now`. */
function upcomingContestsOfProblem(db: Db, now: Date) {
  return db
    .select({ one: sql`1` })
    .from(contestProblem)
    .innerJoin(contest, eq(contest.id, contestProblem.contestId))
    .where(
      and(
        eq(contestProblem.problemId, problem.id),
        eq(contest.isArchived, false),
        gt(contest.startsAt, now),
      ),
    );
}

/** SQL true when the outer query's `problem` row is in no contest still to start at `now`. */
export function notInUpcomingContest(db: Db, now: Date): SQL {
  return notExists(upcomingContestsOfProblem(db, now));
}

/** True when the problem with `slug` is in a contest still to start at `now`. */
export async function isHiddenByUpcomingContest(db: Db, slug: string, now: Date): Promise<boolean> {
  const [row] = await db
    .select({ id: problem.id })
    .from(problem)
    .where(and(eq(problem.slug, slug), sql`exists (${upcomingContestsOfProblem(db, now)})`));
  return row !== undefined;
}

/** Answers 404, as for a problem that does not exist, for a hidden problem's `:slug` routes. */
export const hideUpcomingContestProblems = createMiddleware<AppEnv>(async (c, next) => {
  const slug = c.req.param("slug");
  if (
    slug !== undefined &&
    (await isHiddenByUpcomingContest(c.get("db"), slug, c.get("clock")()))
  ) {
    return fail("Problem not found", "NOT_FOUND", 404);
  }
  await next();
});
