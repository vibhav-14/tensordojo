// Read-side queries for study plans. Like the catalogue, every query selects only the columns
// a DTO needs and maps rows field by field. Archived plans are never returned, and archived
// problems, and problems hidden by a contest that has not started, drop out of a plan: they
// are not listed and not counted.
import type {
  ProblemSummaryDto,
  StudyPlanDto,
  StudyPlanSectionDto,
  StudyPlanSummaryDto,
} from "@tensordojo/shared";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { solvedBy, tagSlugsByProblem } from "../catalogue/queries.js";
import { notHiddenByContest } from "../contests/visibility.js";
import type { Db } from "../db/index.js";
import { problem, studyPlan, studyPlanItem, studyPlanSection } from "../db/schema/index.js";

const planNotArchived = eq(studyPlan.isArchived, false);
const problemNotArchived = eq(problem.isArchived, false);

/** The plan problems shown at `now`: live, and not hidden by a contest. */
const problemShown = (db: Db, now: Date) => and(problemNotArchived, notHiddenByContest(db, now));

/**
 * Non-archived plans by position, then title, then slug. The "C" collation keeps the order
 * the same on every Postgres build and PGlite, as in the catalogue.
 */
export async function listStudyPlans(
  db: Db,
  userId: string | null,
  now: Date,
): Promise<StudyPlanSummaryDto[]> {
  const rows = await db
    .select({
      slug: studyPlan.slug,
      title: studyPlan.title,
      description: studyPlan.description,
      isPremium: studyPlan.isPremium,
      problemCount: count(problem.id),
      solvedCount: sql<number>`count(${problem.id}) filter (where ${solvedBy(db, userId)})`.mapWith(
        Number,
      ),
    })
    .from(studyPlan)
    .leftJoin(studyPlanSection, eq(studyPlanSection.planId, studyPlan.id))
    .leftJoin(studyPlanItem, eq(studyPlanItem.sectionId, studyPlanSection.id))
    // An archived or hidden problem matches no row here, so count(problem.id) skips it.
    .leftJoin(problem, and(eq(problem.id, studyPlanItem.problemId), problemShown(db, now)))
    .where(planNotArchived)
    .groupBy(studyPlan.id)
    .orderBy(
      asc(studyPlan.position),
      sql`lower(${studyPlan.title}) collate "C"`,
      sql`${studyPlan.slug} collate "C"`,
    );
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    description: r.description,
    isPremium: r.isPremium,
    problemCount: r.problemCount,
    solvedCount: r.solvedCount,
  }));
}

/**
 * A non-archived plan with its sections in order, each listing its non-archived problems in
 * order, or null when there is none. A section whose problems are all archived is left out.
 */
export async function getStudyPlan(
  db: Db,
  slug: string,
  userId: string | null,
  now: Date,
): Promise<StudyPlanDto | null> {
  const [plan] = await db
    .select({
      id: studyPlan.id,
      slug: studyPlan.slug,
      title: studyPlan.title,
      description: studyPlan.description,
      isPremium: studyPlan.isPremium,
    })
    .from(studyPlan)
    .where(and(eq(studyPlan.slug, slug), planNotArchived));
  if (!plan) return null;

  const [sections, items] = await Promise.all([
    db
      .select({
        id: studyPlanSection.id,
        title: studyPlanSection.title,
        description: studyPlanSection.description,
      })
      .from(studyPlanSection)
      .where(eq(studyPlanSection.planId, plan.id))
      .orderBy(asc(studyPlanSection.position)),
    db
      .select({
        sectionId: studyPlanItem.sectionId,
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        difficulty: problem.difficulty,
        isPremium: problem.isPremium,
        solved: solvedBy(db, userId),
      })
      .from(studyPlanItem)
      .innerJoin(studyPlanSection, eq(studyPlanSection.id, studyPlanItem.sectionId))
      .innerJoin(problem, and(eq(problem.id, studyPlanItem.problemId), problemShown(db, now)))
      .where(eq(studyPlanSection.planId, plan.id))
      // The slug tie-break keeps the order stable if two items ever share a position.
      .orderBy(asc(studyPlanItem.position), sql`${problem.slug} collate "C"`),
  ]);
  const tags = await tagSlugsByProblem(
    db,
    items.map((i) => i.id),
  );

  const problemsBySection = new Map<string, ProblemSummaryDto[]>();
  for (const item of items) {
    const summary: ProblemSummaryDto = {
      slug: item.slug,
      title: item.title,
      difficulty: item.difficulty,
      tags: tags.get(item.id) ?? [],
      isPremium: item.isPremium,
      solved: item.solved,
    };
    const list = problemsBySection.get(item.sectionId);
    if (list) list.push(summary);
    else problemsBySection.set(item.sectionId, [summary]);
  }
  const mapped: StudyPlanSectionDto[] = sections.flatMap((s) => {
    const problems = problemsBySection.get(s.id);
    return problems ? [{ title: s.title, description: s.description, problems }] : [];
  });
  const all = mapped.flatMap((s) => s.problems);

  return {
    slug: plan.slug,
    title: plan.title,
    description: plan.description,
    isPremium: plan.isPremium,
    problemCount: all.length,
    solvedCount: all.filter((p) => p.solved).length,
    sections: mapped,
  };
}
