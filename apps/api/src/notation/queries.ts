// Read-side queries for the notation library. Like the catalogue, each query selects only the
// columns the DTO needs and maps rows field by field. Archived entries are never returned.
import type { LessonRefDto, NotationEntryDto } from "@tensordojo/shared";
import { and, asc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { escapeLike } from "../catalogue/queries.js";
import { course, courseModule, lesson, lessonNotation, notation, type Db } from "../db/index.js";
import { lessonIsLive, lessonReadingOrder, lessonRefColumns, toLessonRef } from "./lesson-refs.js";

export interface NotationFilters {
  /** Already trimmed; matched as a literal substring. */
  q?: string;
  category?: string;
}

/**
 * A literal, case-insensitive substring match on the words (slug, reading, meaning) and on the
 * LaTeX source, so both "sum" and "\sum" find the summation sign.
 */
function matchesText(q: string): SQL {
  const pattern = `%${escapeLike(q)}%`;
  return or(
    ...[notation.slug, notation.reading, notation.meaningMd, notation.symbolLatex].map(
      (column) => sql`${column} ilike ${pattern} escape '\\'`,
    ),
  )!;
}

/** Live entries by category, then position (slug breaks ties), each with its lessons. */
export async function listNotation(db: Db, filters: NotationFilters): Promise<NotationEntryDto[]> {
  const conditions: SQL[] = [eq(notation.isArchived, false)];
  if (filters.category) conditions.push(eq(notation.category, filters.category));
  if (filters.q) conditions.push(matchesText(filters.q));

  const rows = await db
    .select({
      id: notation.id,
      slug: notation.slug,
      symbolLatex: notation.symbolLatex,
      reading: notation.reading,
      meaningMd: notation.meaningMd,
      exampleLatex: notation.exampleLatex,
      category: notation.category,
    })
    .from(notation)
    .where(and(...conditions))
    .orderBy(
      sql`${notation.category} collate "C"`,
      asc(notation.position),
      sql`${notation.slug} collate "C"`,
    );
  const lessons = await lessonsByNotation(
    db,
    rows.map((r) => r.id),
  );

  return rows.map((r) => ({
    slug: r.slug,
    symbolLatex: r.symbolLatex,
    reading: r.reading,
    meaning: r.meaningMd,
    exampleLatex: r.exampleLatex,
    category: r.category,
    lessons: lessons.get(r.id) ?? [],
  }));
}

/** The live lessons that introduce each entry, in reading order. */
async function lessonsByNotation(
  db: Db,
  notationIds: string[],
): Promise<Map<string, LessonRefDto[]>> {
  const byNotation = new Map<string, LessonRefDto[]>();
  if (notationIds.length === 0) return byNotation;
  const rows = await db
    .select({ notationId: lessonNotation.notationId, ...lessonRefColumns })
    .from(lessonNotation)
    .innerJoin(lesson, eq(lesson.id, lessonNotation.lessonId))
    .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
    .innerJoin(course, eq(course.id, lesson.courseId))
    .where(and(inArray(lessonNotation.notationId, notationIds), lessonIsLive))
    .orderBy(...lessonReadingOrder);
  for (const row of rows) {
    const list = byNotation.get(row.notationId);
    if (list) list.push(toLessonRef(row));
    else byNotation.set(row.notationId, [toLessonRef(row)]);
  }
  return byNotation;
}
