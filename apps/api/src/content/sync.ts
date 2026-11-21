// Writes validated problems into the database in one transaction. Problems are
// matched by slug and never deleted: one that leaves the content tree is archived,
// because submissions keep referencing it.
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { problem, problemTag, tag, testCase, type JsonValue } from "../db/schema/index.js";
import type { LoadedProblem, LoadedTestCase } from "./loader.js";

export interface SyncSummary {
  created: number;
  updated: number;
  unchanged: number;
  archived: number;
  /** Test case rows inserted, updated or deleted. */
  testCases: number;
}

// Arbitrary constant naming the content-sync advisory lock.
const SYNC_LOCK_KEY = 7_300_118_265;

/** "linear-algebra" -> "Linear algebra". */
function tagName(slug: string): string {
  const words = slug.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** JSON equality as Postgres jsonb sees it: object key order is irrelevant and -0 equals 0. */
function jsonEqual(a: JsonValue, b: JsonValue): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => jsonEqual(v, b[i]!))
    );
  }
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length && keys.every((k) => k in b && jsonEqual(a[k]!, b[k]!))
  );
}

async function syncTags(tx: Db, problemId: string, slugs: string[]): Promise<void> {
  await tx
    .insert(tag)
    .values(slugs.map((slug) => ({ slug, name: tagName(slug) })))
    .onConflictDoNothing({ target: tag.slug });
  const tagIds = (await tx.select({ id: tag.id }).from(tag).where(inArray(tag.slug, slugs))).map(
    (t) => t.id,
  );
  await tx
    .delete(problemTag)
    .where(and(eq(problemTag.problemId, problemId), notInArray(problemTag.tagId, tagIds)));
  await tx
    .insert(problemTag)
    .values(tagIds.map((tagId) => ({ problemId, tagId })))
    .onConflictDoNothing();
}

/** Upserts cases by case key, rewriting only rows that differ; returns rows written. */
async function syncTestCases(tx: Db, problemId: string, cases: LoadedTestCase[]): Promise<number> {
  const existing = new Map(
    (await tx.select().from(testCase).where(eq(testCase.problemId, problemId))).map((r) => [
      r.caseKey,
      r,
    ]),
  );
  let written = 0;
  for (const c of cases) {
    const values = {
      name: c.name,
      inputs: c.inputs,
      expected: c.expected,
      isPublic: c.isPublic,
      position: c.position,
    };
    const row = existing.get(c.key);
    if (!row) {
      await tx.insert(testCase).values({ problemId, caseKey: c.key, ...values });
      written++;
    } else if (
      row.name !== c.name ||
      row.isPublic !== c.isPublic ||
      row.position !== c.position ||
      !jsonEqual(row.inputs, c.inputs) ||
      !jsonEqual(row.expected, c.expected)
    ) {
      await tx.update(testCase).set(values).where(eq(testCase.id, row.id));
      written++;
    }
  }
  const removed = await tx
    .delete(testCase)
    .where(
      and(
        eq(testCase.problemId, problemId),
        notInArray(
          testCase.caseKey,
          cases.map((c) => c.key),
        ),
      ),
    )
    .returning({ id: testCase.id });
  return written + removed.length;
}

/**
 * Makes the database match `problems` in one transaction and reports what changed.
 * A problem whose content hash is unchanged (and that is not archived) is not touched.
 */
export async function syncProblems(db: Db, problems: LoadedProblem[]): Promise<SyncSummary> {
  // An empty list would archive the whole catalogue; that is never what a seed means.
  if (problems.length === 0) throw new Error("syncProblems: no problems to sync");
  return db.transaction(async (tx) => {
    // Two deploys seeding at once would race on the same rows; the second waits here.
    await tx.execute(sql`select pg_advisory_xact_lock(${SYNC_LOCK_KEY})`);
    const summary: SyncSummary = {
      created: 0,
      updated: 0,
      unchanged: 0,
      archived: 0,
      testCases: 0,
    };
    const existing = new Map(
      (
        await tx
          .select({
            id: problem.id,
            slug: problem.slug,
            contentHash: problem.contentHash,
            isArchived: problem.isArchived,
          })
          .from(problem)
      ).map((r) => [r.slug, r]),
    );

    for (const p of problems) {
      const row = existing.get(p.slug);
      if (row && row.contentHash === p.contentHash && !row.isArchived) {
        summary.unchanged++;
        continue;
      }
      const values = {
        slug: p.slug,
        title: p.title,
        difficulty: p.difficulty,
        statementMd: p.statementMd,
        starterCode: p.starterCode,
        referenceSolution: p.referenceSolution,
        functionMetadata: p.functionMetadata,
        rtol: p.rtol,
        atol: p.atol,
        isPremium: p.isPremium,
        visualizationKey: p.visualizationKey,
        relatedSlugs: p.relatedSlugs,
        contentHash: p.contentHash,
        isArchived: false,
      };
      let problemId: string;
      if (row) {
        await tx
          .update(problem)
          .set({ ...values, updatedAt: sql`now()` })
          .where(eq(problem.id, row.id));
        problemId = row.id;
        summary.updated++;
      } else {
        const [inserted] = await tx.insert(problem).values(values).returning({ id: problem.id });
        problemId = inserted!.id;
        summary.created++;
      }
      await syncTags(tx, problemId, p.tags);
      summary.testCases += await syncTestCases(tx, problemId, p.testCases);
    }

    const contentSlugs = problems.map((p) => p.slug);
    const archived = await tx
      .update(problem)
      .set({ isArchived: true, updatedAt: sql`now()` })
      .where(and(eq(problem.isArchived, false), notInArray(problem.slug, contentSlugs)))
      .returning({ id: problem.id });
    summary.archived = archived.length;

    // Archived problems keep their links, so only tags no problem uses at all are removed.
    await tx
      .delete(tag)
      .where(sql`not exists (select 1 from ${problemTag} where ${problemTag.tagId} = ${tag.id})`);
    return summary;
  });
}
