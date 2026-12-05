// Read-side queries for roadmaps and the topic map. Every query selects only the columns a DTO
// needs and maps rows field by field. Archived roadmaps are never returned, and archived
// lessons drop out everywhere: not listed, not counted, and never an end of a topic map edge.
// A lesson's own flag is enough to tell it is live: the content sync archives every lesson of
// a course or module it archives.
import type {
  RoadmapDto,
  RoadmapStepDto,
  RoadmapSummaryDto,
  TopicMapDto,
  TopicMapNodeDto,
} from "@tensordojo/shared";
import { and, asc, eq, exists, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/index.js";
import {
  course,
  courseModule,
  lesson,
  lessonPrerequisite,
  lessonProgress,
  roadmap,
  roadmapStep,
  roadmapStepLesson,
} from "../db/schema/index.js";

const roadmapNotArchived = eq(roadmap.isArchived, false);
const lessonNotArchived = eq(lesson.isArchived, false);

/** Whether `userId` has marked the current lesson row done; always false for a visitor. */
function completedBy(db: Db, userId: string | null): SQL<boolean> {
  if (userId === null) return sql<boolean>`false`;
  const row = db
    .select({ one: sql`1` })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lesson.id)));
  return sql<boolean>`${exists(row)}`;
}

/**
 * Non-archived roadmaps by position, then slug ("C" collation, so the order is the same on
 * every Postgres build and PGlite). The loader lists a lesson at most once per roadmap.
 */
export async function listRoadmaps(db: Db, userId: string | null): Promise<RoadmapSummaryDto[]> {
  const rows = await db
    .select({
      slug: roadmap.slug,
      title: roadmap.title,
      summary: roadmap.summary,
      section: roadmap.section,
      lessonCount: sql<number>`count(${lesson.id})`.mapWith(Number),
      completedCount:
        sql<number>`count(${lesson.id}) filter (where ${completedBy(db, userId)})`.mapWith(Number),
    })
    .from(roadmap)
    .leftJoin(roadmapStep, eq(roadmapStep.roadmapId, roadmap.id))
    .leftJoin(roadmapStepLesson, eq(roadmapStepLesson.stepId, roadmapStep.id))
    // An archived lesson matches no row here, so the counts skip it.
    .leftJoin(lesson, and(eq(lesson.id, roadmapStepLesson.lessonId), lessonNotArchived))
    .where(roadmapNotArchived)
    .groupBy(roadmap.id)
    .orderBy(asc(roadmap.position), sql`${roadmap.slug} collate "C"`);
  return rows.map((r) => ({
    slug: r.slug,
    title: r.title,
    summary: r.summary,
    section: r.section,
    lessonCount: r.lessonCount,
    completedCount: r.completedCount,
  }));
}

/**
 * A non-archived roadmap with its steps in order, each listing its live lessons in order, or
 * null when there is none. Unlike a study plan section, a step whose lessons were all archived
 * is still shown, with an empty list: a step is a milestone with its own title and
 * description, and dropping it would renumber the steps after it.
 */
export async function getRoadmap(
  db: Db,
  slug: string,
  userId: string | null,
): Promise<RoadmapDto | null> {
  const [found] = await db
    .select({
      id: roadmap.id,
      slug: roadmap.slug,
      title: roadmap.title,
      summary: roadmap.summary,
      section: roadmap.section,
    })
    .from(roadmap)
    .where(and(eq(roadmap.slug, slug), roadmapNotArchived));
  if (!found) return null;

  const [steps, items] = await Promise.all([
    db
      .select({
        id: roadmapStep.id,
        title: roadmapStep.title,
        description: roadmapStep.description,
      })
      .from(roadmapStep)
      .where(eq(roadmapStep.roadmapId, found.id))
      .orderBy(asc(roadmapStep.position)),
    db
      .select({
        stepId: roadmapStepLesson.stepId,
        courseSlug: course.slug,
        slug: lesson.slug,
        title: lesson.title,
        completed: completedBy(db, userId),
      })
      .from(roadmapStepLesson)
      .innerJoin(roadmapStep, eq(roadmapStep.id, roadmapStepLesson.stepId))
      .innerJoin(lesson, and(eq(lesson.id, roadmapStepLesson.lessonId), lessonNotArchived))
      .innerJoin(course, eq(course.id, lesson.courseId))
      .where(eq(roadmapStep.roadmapId, found.id))
      // The key tie-break keeps the order stable if two lessons ever share a position.
      .orderBy(
        asc(roadmapStepLesson.position),
        sql`${course.slug} collate "C"`,
        sql`${lesson.slug} collate "C"`,
      ),
  ]);

  const lessonsByStep = new Map<string, RoadmapStepDto["lessons"]>();
  for (const item of items) {
    const ref = {
      courseSlug: item.courseSlug,
      slug: item.slug,
      title: item.title,
      completed: item.completed,
    };
    const list = lessonsByStep.get(item.stepId);
    if (list) list.push(ref);
    else lessonsByStep.set(item.stepId, [ref]);
  }

  return {
    slug: found.slug,
    title: found.title,
    summary: found.summary,
    section: found.section,
    lessonCount: items.length,
    completedCount: items.filter((i) => i.completed).length,
    steps: steps.map((s) => ({
      title: s.title,
      description: s.description,
      lessons: lessonsByStep.get(s.id) ?? [],
    })),
  };
}

const nodeId = (courseSlug: string, lessonSlug: string) => `${courseSlug}/${lessonSlug}`;

/**
 * Every live lesson as a node, in curriculum order (course, module, lesson), and every
 * prerequisite between two live lessons as an edge from the prerequisite to the lesson that
 * needs it. Two queries whatever the size of the curriculum.
 */
export async function getTopicMap(db: Db, userId: string | null): Promise<TopicMapDto> {
  const prerequisite = alias(lesson, "prerequisite");
  const prerequisiteCourse = alias(course, "prerequisite_course");

  const [nodeRows, edgeRows] = await Promise.all([
    db
      .select({
        courseSlug: course.slug,
        courseTitle: course.title,
        slug: lesson.slug,
        title: lesson.title,
        moduleTitle: courseModule.title,
        completed: completedBy(db, userId),
      })
      .from(lesson)
      .innerJoin(course, eq(course.id, lesson.courseId))
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .where(lessonNotArchived)
      .orderBy(
        asc(course.position),
        sql`${course.slug} collate "C"`,
        asc(courseModule.position),
        asc(lesson.position),
        sql`${lesson.slug} collate "C"`,
      ),
    db
      .select({
        fromCourse: prerequisiteCourse.slug,
        fromSlug: prerequisite.slug,
        toCourse: course.slug,
        toSlug: lesson.slug,
      })
      .from(lessonPrerequisite)
      .innerJoin(lesson, and(eq(lesson.id, lessonPrerequisite.lessonId), lessonNotArchived))
      .innerJoin(course, eq(course.id, lesson.courseId))
      .innerJoin(
        prerequisite,
        and(
          eq(prerequisite.id, lessonPrerequisite.prerequisiteId),
          eq(prerequisite.isArchived, false),
        ),
      )
      .innerJoin(prerequisiteCourse, eq(prerequisiteCourse.id, prerequisite.courseId))
      .orderBy(
        sql`${course.slug} collate "C"`,
        sql`${lesson.slug} collate "C"`,
        asc(lessonPrerequisite.position),
      ),
  ]);

  const nodes: TopicMapNodeDto[] = nodeRows.map((r) => ({
    id: nodeId(r.courseSlug, r.slug),
    courseSlug: r.courseSlug,
    courseTitle: r.courseTitle,
    slug: r.slug,
    title: r.title,
    moduleTitle: r.moduleTitle,
    completed: r.completed,
  }));
  const edges = edgeRows.map((r) => ({
    from: nodeId(r.fromCourse, r.fromSlug),
    to: nodeId(r.toCourse, r.toSlug),
  }));
  return { nodes, edges };
}
