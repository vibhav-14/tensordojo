// The library: every reading live lessons cite, by course, with one entry per work.
import type { LibraryCourseDto, LibraryReadingDto, ReadingDto } from "@tensordojo/shared";
import { and, asc, eq, sql } from "drizzle-orm";
import { readingIdentity } from "../content/study-loader.js";
import type { Db } from "../db/index.js";
import { course, courseModule, lesson } from "../db/schema/index.js";

/** A live lesson that cites at least one reading. */
export interface CitingLessonRow {
  courseSlug: string;
  courseTitle: string;
  moduleSlug: string;
  moduleTitle: string;
  lessonSlug: string;
  lessonTitle: string;
  readings: ReadingDto[];
}

/**
 * The citing courses, in row order, each with one entry per work it cites. Two readings are the
 * same work by the validators' rule (the URL, else the title and the year); the validators also
 * make every lesson describe a work identically, and reject a lesson that cites it twice.
 */
export function groupReadings(rows: CitingLessonRow[]): LibraryCourseDto[] {
  const courses = new Map<string, LibraryCourseDto & { works: Map<string, LibraryReadingDto> }>();
  for (const row of rows) {
    let entry = courses.get(row.courseSlug);
    if (!entry) {
      entry = {
        slug: row.courseSlug,
        title: row.courseTitle,
        modules: [],
        readings: [],
        works: new Map(),
      };
      courses.set(row.courseSlug, entry);
    }
    if (!entry.modules.some((m) => m.slug === row.moduleSlug)) {
      entry.modules.push({ slug: row.moduleSlug, title: row.moduleTitle });
    }
    for (const { kind, title, authors, year, url, where, level, why } of row.readings) {
      const identity = readingIdentity({ url, title, year });
      let work = entry.works.get(identity);
      if (!work) {
        work = { kind, title, authors, year, url, citations: [] };
        entry.works.set(identity, work);
        entry.readings.push(work);
      }
      work.citations.push({
        moduleSlug: row.moduleSlug,
        lessonSlug: row.lessonSlug,
        lessonTitle: row.lessonTitle,
        where,
        level,
        why,
      });
    }
  }
  return [...courses.values()].map(({ slug, title, modules, readings }) => ({
    slug,
    title,
    modules,
    readings,
  }));
}

/** Every work cited by a live lesson, under each course that cites it, in reading order. */
export async function listLibrary(db: Db): Promise<LibraryCourseDto[]> {
  const rows = await db
    .select({
      courseSlug: course.slug,
      courseTitle: course.title,
      moduleSlug: courseModule.slug,
      moduleTitle: courseModule.title,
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
  return groupReadings(rows);
}
