// The pieces every "which lessons use this?" query shares: notation lists the lessons that
// introduce an entry, a lab the lessons that embed it. A lesson counts only while it, its
// module and its course are all live, and lessons come in course order, then module order,
// then lesson order, as a reader meets them.
import type { LessonRefDto } from "@tensordojo/shared";
import { and, asc, eq, sql } from "drizzle-orm";
import { course, courseModule, lesson } from "../db/index.js";

export const lessonRefColumns = {
  courseSlug: course.slug,
  slug: lesson.slug,
  title: lesson.title,
};

export const lessonIsLive = and(
  eq(lesson.isArchived, false),
  eq(courseModule.isArchived, false),
  eq(course.isArchived, false),
)!;

export const lessonReadingOrder = [
  asc(course.position),
  sql`${course.slug} collate "C"`,
  asc(courseModule.position),
  asc(lesson.position),
];

export function toLessonRef(row: {
  courseSlug: string;
  slug: string;
  title: string;
}): LessonRefDto {
  return { courseSlug: row.courseSlug, slug: row.slug, title: row.title };
}
