// Writes validated content into the database in one transaction. Problems, study plans and
// the study section are matched by slug and never deleted: one that leaves the content tree
// is archived, because submissions, stars, plan items and lesson progress keep referencing it.
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { tagName } from "./tag-name.js";
import {
  contest,
  course,
  lab,
  notation,
  problem,
  problemTag,
  roadmap,
  studyPlan,
  studyPlanItem,
  studyPlanSection,
  tag,
  testCase,
  type JsonValue,
} from "../db/schema/index.js";
import {
  ContentError,
  type LoadedContent,
  type LoadedProblem,
  type LoadedStudyPlan,
  type LoadedTestCase,
} from "./loader.js";
import { writeContests } from "./contest-sync.js";
import {
  type RowCounts,
  writeCourses,
  writeLabs,
  writeNotation,
  writeRoadmaps,
} from "./study-sync.js";

export type { RowCounts } from "./study-sync.js";

export interface SyncSummary extends RowCounts {
  /** Test case rows inserted, updated or deleted. */
  testCases: number;
}

export type StudyPlanSyncSummary = RowCounts;

export interface ContentSyncSummary {
  problems: SyncSummary;
  studyPlans: StudyPlanSyncSummary;
  labs: RowCounts;
  notation: RowCounts;
  courses: RowCounts;
  lessons: RowCounts;
  roadmaps: RowCounts;
  contests: RowCounts;
}

// Arbitrary constant naming the content-sync advisory lock.
const SYNC_LOCK_KEY = 7_300_118_265;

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

/** Runs `write` in one transaction holding the content-sync lock. */
function inSyncTransaction<T>(db: Db, write: (tx: Db) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    // Two deploys seeding at once would race on the same rows; the second waits here.
    await tx.execute(sql`select pg_advisory_xact_lock(${SYNC_LOCK_KEY})`);
    return write(tx);
  });
}

function assertSomeProblems(problems: LoadedProblem[], caller: string): void {
  // An empty list would archive the whole catalogue; that is never what a seed means.
  if (problems.length === 0) throw new Error(`${caller}: no problems to sync`);
}

/**
 * Makes the database match `problems` in one transaction and reports what changed.
 * A problem whose content hash is unchanged (and that is not archived) is not touched.
 * Study plans are left as they are; syncContent syncs both.
 */
export async function syncProblems(db: Db, problems: LoadedProblem[]): Promise<SyncSummary> {
  assertSomeProblems(problems, "syncProblems");
  return inSyncTransaction(db, (tx) => writeProblems(tx, problems));
}

/**
 * The seed CLI flag for each opt-in below. Without its opt-in, a sync refuses to archive every
 * live row of a kind when the content has none of it: a missing or empty directory usually
 * means CONTENT_DIR points at the wrong place.
 */
export const ALLOW_EMPTY_FLAGS = {
  allowEmptyStudyPlans: "--allow-empty-study-plans",
  allowEmptyLabs: "--allow-empty-labs",
  allowEmptyNotation: "--allow-empty-notation",
  allowEmptyCourses: "--allow-empty-courses",
  allowEmptyRoadmaps: "--allow-empty-roadmaps",
  allowEmptyContests: "--allow-empty-contests",
} as const;

export type SyncContentOptions = Partial<Record<keyof typeof ALLOW_EMPTY_FLAGS, boolean>> & {
  /** The time contests are checked against; now unless a test says otherwise. */
  now?: Date;
};

interface EmptyGuard {
  option: keyof typeof ALLOW_EMPTY_FLAGS;
  /** The content directory, reported as the issue's item. */
  dir: string;
  what: string;
  loaded: (content: LoadedContent) => number;
  live: (tx: Db) => Promise<number>;
}

const EMPTY_GUARDS: EmptyGuard[] = [
  {
    option: "allowEmptyStudyPlans",
    dir: "study-plans",
    what: "study plans",
    loaded: (c) => c.studyPlans.length,
    live: (tx) => tx.$count(studyPlan, eq(studyPlan.isArchived, false)),
  },
  {
    option: "allowEmptyLabs",
    dir: "labs",
    what: "labs",
    loaded: (c) => c.labs.length,
    live: (tx) => tx.$count(lab, eq(lab.isArchived, false)),
  },
  {
    option: "allowEmptyNotation",
    dir: "notation",
    what: "notation entries",
    loaded: (c) => c.notation.length,
    live: (tx) => tx.$count(notation, eq(notation.isArchived, false)),
  },
  {
    option: "allowEmptyCourses",
    dir: "courses",
    what: "courses",
    loaded: (c) => c.courses.length,
    live: (tx) => tx.$count(course, eq(course.isArchived, false)),
  },
  {
    option: "allowEmptyRoadmaps",
    dir: "roadmaps",
    what: "roadmaps",
    loaded: (c) => c.roadmaps.length,
    live: (tx) => tx.$count(roadmap, eq(roadmap.isArchived, false)),
  },
  {
    option: "allowEmptyContests",
    dir: "contests",
    what: "contests",
    loaded: (c) => c.contests.length,
    live: (tx) => tx.$count(contest, eq(contest.isArchived, false)),
  },
];

/** Throws a ContentError for every kind the content lacks while the database has live rows. */
async function refuseToArchiveAll(
  tx: Db,
  content: LoadedContent,
  options: SyncContentOptions,
): Promise<void> {
  const issues = [];
  for (const guard of EMPTY_GUARDS) {
    if (options[guard.option] || guard.loaded(content) > 0) continue;
    const live = await guard.live(tx);
    if (live === 0) continue;
    issues.push({
      problem: guard.dir,
      message:
        `no ${guard.what} found, but ${live} live ${guard.what} would be archived; check that ` +
        `CONTENT_DIR points at the content directory, or pass ${ALLOW_EMPTY_FLAGS[guard.option]} ` +
        `(${guard.option}) to archive them all`,
    });
  }
  if (issues.length > 0) throw new ContentError(issues);
}

/**
 * Makes the database match all content in one transaction: problems first, then the study
 * plans that reference them, then labs, notation, courses with their modules and lessons,
 * roadmaps, and contests. Either everything is written or nothing is.
 */
export async function syncContent(
  db: Db,
  content: LoadedContent,
  options: SyncContentOptions = {},
): Promise<ContentSyncSummary> {
  assertSomeProblems(content.problems, "syncContent");
  return inSyncTransaction(db, async (tx) => {
    await refuseToArchiveAll(tx, content, options);
    const problems = await writeProblems(tx, content.problems);
    const studyPlans = await writeStudyPlans(tx, content.studyPlans);
    const labs = await writeLabs(tx, content.labs);
    const notationSummary = await writeNotation(tx, content.notation);
    const { courses, lessons } = await writeCourses(tx, content.courses);
    const roadmaps = await writeRoadmaps(tx, content.roadmaps);
    const contests = await writeContests(tx, content.contests, options.now);
    return {
      problems,
      studyPlans,
      labs,
      notation: notationSummary,
      courses,
      lessons,
      roadmaps,
      contests,
    };
  });
}

async function writeProblems(tx: Db, problems: LoadedProblem[]): Promise<SyncSummary> {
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
      kind: p.kind,
      statementMd: p.statementMd,
      starterCode: p.starterCode,
      referenceSolution: p.referenceSolution,
      functionMetadata: p.functionMetadata,
      program: p.program,
      rtol: p.rtol,
      atol: p.atol,
      isPremium: p.isPremium,
      company: p.company,
      visualizationKey: p.visualizationKey,
      relatedSlugs: p.relatedSlugs,
      notationSlugs: p.notationSlugs,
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

  // Keep every tag's name in step with the naming rule, including tags whose problems did not
  // change this run, so a rule change (such as a new acronym) reaches existing tags.
  for (const t of await tx.select({ id: tag.id, slug: tag.slug, name: tag.name }).from(tag)) {
    const name = tagName(t.slug);
    if (name !== t.name) await tx.update(tag).set({ name }).where(eq(tag.id, t.id));
  }
  return summary;
}

/** Problem ids by slug for every problem the plans list; throws if one is missing. */
async function problemIdsFor(tx: Db, plans: LoadedStudyPlan[]): Promise<Map<string, string>> {
  const slugs = [...new Set(plans.flatMap((p) => p.sections.flatMap((s) => s.problemSlugs)))];
  if (slugs.length === 0) return new Map();
  const rows = await tx
    .select({ id: problem.id, slug: problem.slug })
    .from(problem)
    .where(inArray(problem.slug, slugs));
  const ids = new Map(rows.map((r) => [r.slug, r.id]));
  const missing = slugs.filter((s) => !ids.has(s));
  if (missing.length > 0) {
    throw new Error(`study plans reference problems that do not exist: ${missing.join(", ")}`);
  }
  return ids;
}

/** Replaces a plan's sections and their items with the ones in `plan`. */
async function replaceSections(
  tx: Db,
  planId: string,
  plan: LoadedStudyPlan,
  problemIds: Map<string, string>,
): Promise<void> {
  // Items go with their sections (on delete cascade).
  await tx.delete(studyPlanSection).where(eq(studyPlanSection.planId, planId));
  for (const [position, section] of plan.sections.entries()) {
    const [inserted] = await tx
      .insert(studyPlanSection)
      .values({ planId, title: section.title, description: section.description, position })
      .returning({ id: studyPlanSection.id });
    await tx.insert(studyPlanItem).values(
      section.problemSlugs.map((slug, itemPosition) => ({
        sectionId: inserted!.id,
        problemId: problemIds.get(slug)!,
        position: itemPosition,
      })),
    );
  }
}

/**
 * Upserts plans by slug. A plan whose content hash is unchanged (and that is not archived)
 * is not touched; any other plan has its row rewritten and its sections replaced. Plans
 * missing from `plans` are archived.
 */
async function writeStudyPlans(tx: Db, plans: LoadedStudyPlan[]): Promise<StudyPlanSyncSummary> {
  const summary: StudyPlanSyncSummary = { created: 0, updated: 0, unchanged: 0, archived: 0 };
  const problemIds = await problemIdsFor(tx, plans);
  const existing = new Map(
    (
      await tx
        .select({
          id: studyPlan.id,
          slug: studyPlan.slug,
          contentHash: studyPlan.contentHash,
          isArchived: studyPlan.isArchived,
        })
        .from(studyPlan)
    ).map((r) => [r.slug, r]),
  );

  for (const plan of plans) {
    const row = existing.get(plan.slug);
    if (row && row.contentHash === plan.contentHash && !row.isArchived) {
      summary.unchanged++;
      continue;
    }
    const values = {
      slug: plan.slug,
      title: plan.title,
      description: plan.description,
      isPremium: plan.isPremium,
      position: plan.position,
      contentHash: plan.contentHash,
      isArchived: false,
    };
    let planId: string;
    if (row) {
      await tx
        .update(studyPlan)
        .set({ ...values, updatedAt: sql`now()` })
        .where(eq(studyPlan.id, row.id));
      planId = row.id;
      summary.updated++;
    } else {
      const [inserted] = await tx.insert(studyPlan).values(values).returning({ id: studyPlan.id });
      planId = inserted!.id;
      summary.created++;
    }
    await replaceSections(tx, planId, plan, problemIds);
  }

  const contentSlugs = plans.map((p) => p.slug);
  const archived = await tx
    .update(studyPlan)
    .set({ isArchived: true, updatedAt: sql`now()` })
    .where(and(eq(studyPlan.isArchived, false), notInArray(studyPlan.slug, contentSlugs)))
    .returning({ id: studyPlan.id });
  summary.archived = archived.length;
  return summary;
}
