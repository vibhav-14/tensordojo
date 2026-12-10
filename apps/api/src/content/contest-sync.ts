// Writes loaded contests into the database inside syncContent's transaction. Contests are
// matched by slug and never deleted: one that leaves the content tree is archived, because
// registrations and attempts keep referencing it.
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { contest, contestProblem, problem } from "../db/schema/index.js";
import type { LoadedContest } from "./contest-loader.js";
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
 * Upserts contests by slug. A contest whose content hash is unchanged (and that is not
 * archived) is not touched; any other has its row rewritten and its problem list replaced.
 * Contests missing from `contests` are archived.
 */
export async function writeContests(tx: Db, contests: LoadedContest[]): Promise<RowCounts> {
  const summary: RowCounts = { created: 0, updated: 0, unchanged: 0, archived: 0 };
  const problemIds = await problemIdsFor(tx, contests);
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
