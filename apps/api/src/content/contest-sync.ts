// Writes loaded contests into the database inside syncContent's transaction. Contests are
// matched by slug and never deleted: one that leaves the content tree is archived, because
// registrations and attempts keep referencing it.
import { and, eq, inArray, not, notInArray, or, sql } from "drizzle-orm";
import { inUnfinishedContest } from "../contests/visibility.js";
import type { Db } from "../db/index.js";
import { contest, contestProblem, problem, solved, submission } from "../db/schema/index.js";
import { CONTESTS_DIR, type LoadedContest } from "./contest-loader.js";
import { ContentError } from "./format.js";
import type { RowCounts } from "./study-sync.js";

/** Problem ids by slug for every problem the contests list; throws if one is missing. */
async function problemIdsFor(tx: Db, contests: LoadedContest[]): Promise<Map<string, string>> {
  const slugs = [...new Set(contests.flatMap((c) => c.problems.map((p) => p.slug)))];
  if (slugs.length === 0) return new Map();
  const rows = await tx
    .select({ id: problem.id, slug: problem.slug })
    .from(problem)
    .where(inArray(problem.slug, slugs));
  const ids = new Map(rows.map((r) => [r.slug, r.id]));
  const missing = slugs.filter((s) => !ids.has(s));
  if (missing.length > 0) {
    throw new Error(`contests reference problems that do not exist: ${missing.join(", ")}`);
  }
  return ids;
}

/**
 * Refuses a contest still to start at `now` whose problems someone has already submitted or
 * solved: it would hide practice problems from the people who worked on them. Contest problems
 * must be new.
 */
async function refuseToHidePractisedProblems(
  tx: Db,
  contests: LoadedContest[],
  problemIds: Map<string, string>,
  now: Date,
): Promise<void> {
  const upcoming = contests.filter((c) => c.startsAt > now);
  const ids = [...new Set(upcoming.flatMap((c) => c.problems.map((p) => problemIds.get(p.slug)!)))];
  if (ids.length === 0) return;
  const practised = new Set(
    (
      await tx
        .select({ id: problem.id })
        .from(problem)
        .where(
          and(
            inArray(problem.id, ids),
            or(
              sql`exists (select 1 from ${submission} where ${submission.problemId} = ${problem.id})`,
              sql`exists (select 1 from ${solved} where ${solved.problemId} = ${problem.id})`,
            ),
          ),
        )
    ).map((r) => r.id),
  );
  const issues = upcoming.flatMap((c) =>
    c.problems.flatMap((p, i) =>
      practised.has(problemIds.get(p.slug)!)
        ? [
            {
              problem: `${CONTESTS_DIR}/${c.slug}.yaml`,
              message:
                `problems.${i}.slug: problem "${p.slug}" already has submissions, so a contest ` +
                "that has not started would hide it from people who practised it; use a new problem",
            },
          ]
        : [],
    ),
  );
  if (issues.length > 0) throw new ContentError(issues);
}

/**
 * Refuses a contest that has not ended at `now` with a function problem that was open before this
 * sync: practice hands out the tests and reference solution of an open problem to anyone (see
 * practice/router.ts), so entrants could have them. Open means neither new in this sync nor
 * already held closed by a live contest that has not ended. So a contest can only be extended
 * before it ends.
 */
async function refuseOpenProblems(
  tx: Db,
  contests: LoadedContest[],
  problemIds: Map<string, string>,
  now: Date,
): Promise<void> {
  const unfinished = contests.filter((c) => c.endsAt > now);
  const ids = [
    ...new Set(unfinished.flatMap((c) => c.problems.map((p) => problemIds.get(p.slug)!))),
  ];
  if (ids.length === 0) return;
  const open = new Set(
    (
      await tx
        .select({ id: problem.id })
        .from(problem)
        .where(
          and(
            inArray(problem.id, ids),
            eq(problem.kind, "function"),
            // Rows of this transaction carry its own now().
            sql`${problem.createdAt} < now()`,
            not(inUnfinishedContest(tx, now)),
          ),
        )
    ).map((r) => r.id),
  );
  const issues = unfinished.flatMap((c) =>
    c.problems.flatMap((p, i) =>
      open.has(problemIds.get(p.slug)!)
        ? [
            {
              problem: `${CONTESTS_DIR}/${c.slug}.yaml`,
              message:
                `problems.${i}.slug: problem "${p.slug}" is already open for practice, so its ` +
                "tests and solution are public; use a new problem",
            },
          ]
        : [],
    ),
  );
  if (issues.length > 0) throw new ContentError(issues);
}

/**
 * Upserts contests by slug. A contest whose content hash is unchanged (and that is not
 * archived) is not touched; any other has its row rewritten and its problem list replaced.
 * Contests missing from `contests` are archived. Throws a ContentError, writing nothing, for a
 * contest still to start at `now` that would hide a practised problem, or one not over by `now`
 * whose problem is already open.
 */
export async function writeContests(
  tx: Db,
  contests: LoadedContest[],
  now: Date = new Date(),
): Promise<RowCounts> {
  const summary: RowCounts = { created: 0, updated: 0, unchanged: 0, archived: 0 };
  const problemIds = await problemIdsFor(tx, contests);
  await refuseToHidePractisedProblems(tx, contests, problemIds, now);
  await refuseOpenProblems(tx, contests, problemIds, now);
  const existing = new Map(
    (
      await tx
        .select({
          id: contest.id,
          slug: contest.slug,
          contentHash: contest.contentHash,
          isArchived: contest.isArchived,
        })
        .from(contest)
    ).map((r) => [r.slug, r]),
  );

  for (const c of contests) {
    const row = existing.get(c.slug);
    if (row && row.contentHash === c.contentHash && !row.isArchived) {
      summary.unchanged++;
      continue;
    }
    const values = {
      slug: c.slug,
      title: c.title,
      summary: c.summary,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      format: c.format,
      rated: c.rated,
      contentHash: c.contentHash,
      isArchived: false,
    };
    let contestId: string;
    if (row) {
      await tx
        .update(contest)
        .set({ ...values, updatedAt: sql`now()` })
        .where(eq(contest.id, row.id));
      contestId = row.id;
      summary.updated++;
    } else {
      const [inserted] = await tx.insert(contest).values(values).returning({ id: contest.id });
      contestId = inserted!.id;
      summary.created++;
    }
    await tx.delete(contestProblem).where(eq(contestProblem.contestId, contestId));
    await tx.insert(contestProblem).values(
      c.problems.map((p, position) => ({
        contestId,
        problemId: problemIds.get(p.slug)!,
        label: p.label,
        position,
        points: p.points,
      })),
    );
  }

  const archived = await tx
    .update(contest)
    .set({ isArchived: true, updatedAt: sql`now()` })
    .where(
      and(
        eq(contest.isArchived, false),
        notInArray(
          contest.slug,
          contests.map((c) => c.slug),
        ),
      ),
    )
    .returning({ id: contest.id });
  summary.archived = archived.length;
  return summary;
}
