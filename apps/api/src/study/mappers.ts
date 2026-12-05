// Row -> DTO mappers for the course API. Each copies the DTO's fields one by one, so a column
// added to a study table never reaches a client by accident.
import type {
  CourseSummaryDto,
  LabSummaryDto,
  LessonDto,
  LessonProgressDto,
  LessonRefDto,
  LessonSummaryDto,
  ProblemSummaryDto,
  StudySection,
} from "@tensordojo/shared";

export interface CourseRow {
  slug: string;
  title: string;
  summary: string;
  section: StudySection;
}

/** A live lesson of a course in reading order, with the viewer's completion. */
export interface OrderedLessonRow {
  moduleSlug: string;
  slug: string;
  title: string;
  summary: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface CourseTotals {
  moduleCount: number;
  lessonCount: number;
  estimatedMinutes: number;
  completedCount: number;
  nextLesson: LessonRefDto | null;
}

export function toCourseSummary(row: CourseRow, totals: CourseTotals): CourseSummaryDto {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    section: row.section,
    moduleCount: totals.moduleCount,
    lessonCount: totals.lessonCount,
    estimatedMinutes: totals.estimatedMinutes,
    completedCount: totals.completedCount,
    nextLesson: totals.nextLesson,
  };
}

export function toLessonSummary(row: OrderedLessonRow): LessonSummaryDto {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    estimatedMinutes: row.estimatedMinutes,
    completed: row.completed,
  };
}

export function toLessonRef(row: {
  courseSlug: string;
  slug: string;
  title: string;
}): LessonRefDto {
  return { courseSlug: row.courseSlug, slug: row.slug, title: row.title };
}

export function toLabSummary(row: LabSummaryDto): LabSummaryDto {
  return { key: row.key, title: row.title, summary: row.summary, category: row.category };
}

export function toNotationChip(row: LessonDto["notation"][number]): LessonDto["notation"][number] {
  return { slug: row.slug, symbolLatex: row.symbolLatex, reading: row.reading };
}

export interface ProblemRow {
  slug: string;
  title: string;
  difficulty: ProblemSummaryDto["difficulty"];
  isPremium: boolean;
  solved: boolean;
}

export function toProblemSummary(row: ProblemRow, tags: string[]): ProblemSummaryDto {
  return {
    slug: row.slug,
    title: row.title,
    difficulty: row.difficulty,
    tags,
    isPremium: row.isPremium,
    solved: row.solved,
  };
}

export function toLessonProgress(completedAt: Date | null): LessonProgressDto {
  return { completed: completedAt !== null, completedAt: completedAt?.toISOString() ?? null };
}
