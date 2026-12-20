// Read and write queries for courses, lessons and lesson progress. Every query selects only
// the columns a DTO needs and maps rows through mappers.ts. Archived content is invisible: a
// lesson is live only while it, its module and its course are all live, and a module is shown
// and counted only while it has a live lesson. Progress rows of an archived lesson are kept (the
// reader gets them back if the lesson returns) but never counted.
import type { CourseDto, CourseModuleDto, CourseSummaryDto, LessonDto } from "@tensordojo/shared";
import { and, asc, eq, exists, sql, type SQL } from "drizzle-orm";
import { solvedBy, tagSlugsByProblem } from "../catalogue/queries.js";
import { notHiddenByContest } from "../contests/visibility.js";
import type { Db } from "../db/index.js";
import {
  course,
  courseModule,
  lab,
  lesson,
  lessonLab,
  lessonNotation,
  lessonPrerequisite,
  lessonProblem,
  lessonProgress,
  notation,
  problem,
} from "../db/schema/index.js";
import { notationNoteColumns, toNotationNote } from "../notation/notes.js";
import {
  toCourseSummary,
  toLabSummary,
  toLessonProgress,
  toLessonRef,
  toLessonSummary,
  toProblemSummary,
  type CourseRow,
  type CourseTotals,
  type OrderedLessonRow,
} from "./mappers.js";

const courseLive = eq(course.isArchived, false);
const moduleLive = eq(courseModule.isArchived, false);
const lessonLive = eq(lesson.isArchived, false);

/** True when `userId` completed the outer query's lesson; constant false when anonymous. */
function completedBy(db: Db, userId: string | null): SQL<boolean> {
  if (userId === null) return sql<boolean>`false`;
  const row = db
    .select({ one: sql`1` })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lesson.id)));
  return sql<boolean>`${exists(row)}`;
}

const courseColumns = {
  id: course.id,
  slug: course.slug,
  title: course.title,
  summary: course.summary,
  section: course.section,
};

/**
 * Live lessons in reading order (module by module, each in lesson order): of one course, or
 * of every course when `courseId` is omitted.
 */
async function orderedLessons(
  db: Db,
  userId: string | null,
  courseId?: string,
): Promise<(OrderedLessonRow & { id: string; courseId: string })[]> {
  return db
    .select({
      id: lesson.id,
      courseId: lesson.courseId,
      moduleSlug: courseModule.slug,
      slug: lesson.slug,
      title: lesson.title,
      summary: lesson.summary,
      estimatedMinutes: lesson.estimatedMinutes,
      completed: completedBy(db, userId),
    })
    .from(lesson)
    .innerJoin(courseModule, and(eq(courseModule.id, lesson.moduleId), moduleLive))
    .where(and(courseId === undefined ? undefined : eq(lesson.courseId, courseId), lessonLive))
    .orderBy(asc(courseModule.position), asc(lesson.position));
}

/** A course's totals from its live lessons in reading order, each with its module. */
function totalsOf(courseSlug: string, lessons: OrderedLessonRow[]): CourseTotals {
  const next = lessons.find((l) => !l.completed);
  return {
    moduleCount: new Set(lessons.map((l) => l.moduleSlug)).size,
    lessonCount: lessons.length,
    estimatedMinutes: lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0),
    completedCount: lessons.filter((l) => l.completed).length,
    nextLesson: next ? toLessonRef({ courseSlug, slug: next.slug, title: next.title }) : null,
  };
}

/**
 * Live courses, learn before build (the section enum's order), then by position and slug.
 * The "C" collation keeps the slug tie-break the same on every Postgres build and PGlite.
 */
export async function listCourses(db: Db, userId: string | null): Promise<CourseSummaryDto[]> {
  const [courses, lessons] = await Promise.all([
    db
      .select(courseColumns)
      .from(course)
      .where(courseLive)
      .orderBy(asc(course.section), asc(course.position), sql`${course.slug} collate "C"`),
    // Every live lesson of every course in one query, so the list costs two queries whatever
    // the number of courses; each course's totals and next lesson come from its own rows.
    orderedLessons(db, userId),
  ]);
  const byCourse = new Map<string, OrderedLessonRow[]>();
  for (const l of lessons) {
    const own = byCourse.get(l.courseId);
    if (own) own.push(l);
    else byCourse.set(l.courseId, [l]);
  }
  return courses.map((c) => toCourseSummary(c, totalsOf(c.slug, byCourse.get(c.id) ?? [])));
}

async function findCourse(db: Db, slug: string): Promise<(CourseRow & { id: string }) | null> {
  const [row] = await db
    .select(courseColumns)
    .from(course)
    .where(and(eq(course.slug, slug), courseLive));
  return row ?? null;
}

/** A live course with its live modules and lessons in order, or null when there is none. */
export async function getCourse(
  db: Db,
  slug: string,
  userId: string | null,
): Promise<CourseDto | null> {
  const found = await findCourse(db, slug);
  if (!found) return null;
  const [modules, lessons] = await Promise.all([
    db
      .select({ slug: courseModule.slug, title: courseModule.title, summary: courseModule.summary })
      .from(courseModule)
      .where(and(eq(courseModule.courseId, found.id), moduleLive))
      .orderBy(asc(courseModule.position)),
    orderedLessons(db, userId, found.id),
  ]);
  const mapped: CourseModuleDto[] = modules
    .map((m) => ({
      slug: m.slug,
      title: m.title,
      summary: m.summary,
      lessons: lessons.filter((l) => l.moduleSlug === m.slug).map(toLessonSummary),
    }))
    .filter((m) => m.lessons.length > 0);
  return { ...toCourseSummary(found, totalsOf(found.slug, lessons)), modules: mapped };
}

/** The id of the live lesson `courseSlug/lessonSlug`, or null when there is none. */
export async function findLessonId(
  db: Db,
  courseSlug: string,
  lessonSlug: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: lesson.id })
    .from(lesson)
    .innerJoin(course, and(eq(course.id, lesson.courseId), courseLive))
    .innerJoin(courseModule, and(eq(courseModule.id, lesson.moduleId), moduleLive))
    .where(and(eq(course.slug, courseSlug), eq(lesson.slug, lessonSlug), lessonLive));
  return row?.id ?? null;
}

/**
 * A live lesson with its live prerequisites, problems (not those hidden by a contest at
 * `now`), labs and notation, the viewer's completion, and its neighbours in the course's
 * reading order (across module boundaries), or null when there is none.
 */
export async function getLesson(
  db: Db,
  courseSlug: string,
  lessonSlug: string,
  userId: string | null,
  now: Date,
): Promise<LessonDto | null> {
  const [row] = await db
    .select({
      id: lesson.id,
      courseId: course.id,
      courseTitle: course.title,
      moduleSlug: courseModule.slug,
      moduleTitle: courseModule.title,
      title: lesson.title,
      summary: lesson.summary,
      bodyMd: lesson.bodyMd,
      estimatedMinutes: lesson.estimatedMinutes,
      readings: lesson.readings,
    })
    .from(lesson)
    .innerJoin(course, and(eq(course.id, lesson.courseId), courseLive))
    .innerJoin(courseModule, and(eq(courseModule.id, lesson.moduleId), moduleLive))
    .where(and(eq(course.slug, courseSlug), eq(lesson.slug, lessonSlug), lessonLive));
  if (!row) return null;

  // A prerequisite may sit in another course; it is listed only while it is live itself.
  const prerequisiteRows = db
    .select({ courseSlug: course.slug, slug: lesson.slug, title: lesson.title })
    .from(lessonPrerequisite)
    .innerJoin(lesson, and(eq(lesson.id, lessonPrerequisite.prerequisiteId), lessonLive))
    .innerJoin(course, and(eq(course.id, lesson.courseId), courseLive))
    .innerJoin(courseModule, and(eq(courseModule.id, lesson.moduleId), moduleLive))
    .where(eq(lessonPrerequisite.lessonId, row.id))
    .orderBy(asc(lessonPrerequisite.position));

  const [prerequisites, problems, labs, chips, sequence] = await Promise.all([
    prerequisiteRows,
    db
      .select({
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        difficulty: problem.difficulty,
        isPremium: problem.isPremium,
        solved: solvedBy(db, userId),
      })
      .from(lessonProblem)
      .innerJoin(
        problem,
        and(
          eq(problem.id, lessonProblem.problemId),
          eq(problem.isArchived, false),
          notHiddenByContest(db, now),
        ),
      )
      .where(eq(lessonProblem.lessonId, row.id))
      .orderBy(asc(lessonProblem.position)),
    db
      .select({ key: lab.key, title: lab.title, summary: lab.summary, category: lab.category })
      .from(lessonLab)
      .innerJoin(lab, and(eq(lab.key, lessonLab.labKey), eq(lab.isArchived, false)))
      .where(eq(lessonLab.lessonId, row.id))
      .orderBy(asc(lessonLab.position)),
    db
      .select(notationNoteColumns)
      .from(lessonNotation)
      .innerJoin(
        notation,
        and(eq(notation.id, lessonNotation.notationId), eq(notation.isArchived, false)),
      )
      .where(eq(lessonNotation.lessonId, row.id))
      .orderBy(asc(lessonNotation.position)),
    orderedLessons(db, userId, row.courseId),
  ]);
  const tags = await tagSlugsByProblem(
    db,
    problems.map((p) => p.id),
  );

  const index = sequence.findIndex((l) => l.id === row.id);
  const neighbour = (at: number) => {
    const found = sequence[at];
    return found ? toLessonRef({ courseSlug, slug: found.slug, title: found.title }) : null;
  };

  return {
    courseSlug,
    courseTitle: row.courseTitle,
    moduleSlug: row.moduleSlug,
    moduleTitle: row.moduleTitle,
    slug: lessonSlug,
    title: row.title,
    summary: row.summary,
    bodyMd: row.bodyMd,
    estimatedMinutes: row.estimatedMinutes,
    prerequisites: prerequisites.map(toLessonRef),
    problems: problems.map((p) => toProblemSummary(p, tags.get(p.id) ?? [])),
    labs: labs.map(toLabSummary),
    notation: chips.map(toNotationNote),
    readings: row.readings,
    completed: sequence[index]?.completed ?? false,
    prev: neighbour(index - 1),
    next: neighbour(index + 1),
  };
}

/** Marks a lesson complete; a repeat keeps the first completion time. */
export async function markComplete(db: Db, userId: string, lessonId: string) {
  await db.insert(lessonProgress).values({ userId, lessonId }).onConflictDoNothing();
  const [row] = await db
    .select({ completedAt: lessonProgress.completedAt })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)));
  return toLessonProgress(row?.completedAt ?? null);
}

/** Clears a lesson's completion; clearing one that is not complete is a no-op. */
export async function clearComplete(db: Db, userId: string, lessonId: string) {
  await db
    .delete(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)));
  return toLessonProgress(null);
}
