// The library: every reading live lessons cite, merged into one entry per work.
import type { LibraryReadingDto, ReadingDto } from "@tensordojo/shared";
import { and, asc, eq, sql } from "drizzle-orm";
import { readingIdentity } from "../content/study-loader.js";
import type { Db } from "../db/index.js";
import { course, courseModule, lesson } from "../db/schema/index.js";

/** A live lesson that cites at least one reading. */
export interface CitingLessonRow {
  courseSlug: string;
  courseTitle: string;
  lessonSlug: string;
  lessonTitle: string;
  readings: ReadingDto[];
}

/**
 * One entry per work, in the order the works are first cited. Two readings are the same work by
 * the validators' rule (the URL, else the title and the year), and an entry keeps its first
 * citation's kind, title, authors and year. A lesson cites a work at most once (the validators
 * reject a repeat), so every citation is a different lesson.
 */
export function mergeReadings(rows: CitingLessonRow[]): LibraryReadingDto[] {
  const works = new Map<string, LibraryReadingDto>();
  for (const row of rows) {
    for (const reading of row.readings) {
      const identity = readingIdentity(reading)!;
      let work = works.get(identity);
      if (!work) {
        const { kind, title, authors, year, url } = reading;
        work = { kind, title, authors, year, url, citations: [] };
        works.set(identity, work);
      }
      work.citations.push({
        courseSlug: row.courseSlug,
        courseTitle: row.courseTitle,
        lessonSlug: row.lessonSlug,
        lessonTitle: row.lessonTitle,
        where: reading.where,
        level: reading.level,
        why: reading.why,
      });
    }
  }
  return [...works.values()];
}

/** Every work cited by a live lesson, with its citations in reading order across courses. */
export async function listLibrary(db: Db): Promise<LibraryReadingDto[]> {
  const rows = await db
    .select({
      courseSlug: course.slug,
      courseTitle: course.title,
      lessonSlug: lesson.slug,
      lessonTitle: lesson.title,
      readings: lesson.readings,
    })
    .from(lesson)
    .innerJoin(course, and(eq(course.id, lesson.courseId), eq(course.isArchived, false)))
    .innerJoin(
      courseModule,
      and(eq(courseModule.id, lesson.moduleId), eq(courseModule.isArchived, false)),
    )
    .where(and(eq(lesson.isArchived, false), sql`jsonb_array_length(${lesson.readings}) > 0`))
    // The courses list's order (learn before build), then each course's reading order.
    .orderBy(
      asc(course.section),
      asc(course.position),
      sql`${course.slug} collate "C"`,
      asc(courseModule.position),
      asc(lesson.position),
    );
  return mergeReadings(rows);
}
