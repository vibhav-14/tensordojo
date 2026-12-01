// Read-side queries for the labs index. Each query selects only the columns the DTO needs and
// maps rows field by field. Archived labs are never returned.
import type { LabSummaryDto, LessonRefDto } from "@tensordojo/shared";
import { and, asc, eq, sql } from "drizzle-orm";
import { course, courseModule, lab, lesson, lessonLab, type Db } from "../db/index.js";
import {
  lessonIsLive,
  lessonReadingOrder,
  lessonRefColumns,
  toLessonRef,
} from "../notation/lesson-refs.js";

/** GET /api/labs/:key: the summary plus the live lessons that embed the lab. */
export type LabDetail = LabSummaryDto & { lessons: LessonRefDto[] };

const labColumns = {
  key: lab.key,
  title: lab.title,
  summary: lab.summary,
  category: lab.category,
};

const labIsLive = eq(lab.isArchived, false);

function toLabSummary(row: LabSummaryDto): LabSummaryDto {
  return { key: row.key, title: row.title, summary: row.summary, category: row.category };
}

/** Live labs by category, then position (key breaks ties). */
export async function listLabs(db: Db): Promise<LabSummaryDto[]> {
  const rows = await db
    .select(labColumns)
    .from(lab)
    .where(labIsLive)
    .orderBy(sql`${lab.category} collate "C"`, asc(lab.position), sql`${lab.key} collate "C"`);
  return rows.map(toLabSummary);
}

/** A live lab with the live lessons that embed it in reading order, or null. */
export async function getLab(db: Db, key: string): Promise<LabDetail | null> {
  const [row] = await db
    .select(labColumns)
    .from(lab)
    .where(and(eq(lab.key, key), labIsLive));
  if (!row) return null;
  const lessons = await db
    .select(lessonRefColumns)
    .from(lessonLab)
    .innerJoin(lesson, eq(lesson.id, lessonLab.lessonId))
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .innerJoin(course, eq(course.id, lesson.courseId))
    .where(and(eq(lessonLab.labKey, key), lessonIsLive))
    .orderBy(...lessonReadingOrder);
  return { ...toLabSummary(row), lessons: lessons.map(toLessonRef) };
}
