import type {
  CourseDto,
  CourseSummaryDto,
  LessonDto,
  LessonProgressDto,
  LessonRefDto,
} from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// Courses and lessons carry the viewer's progress, so the viewer id (null for a visitor) is
// the last element of every key.

const get = <T>(path: string, signal: AbortSignal) =>
  apiFetch<T>(path, { signal, cache: "no-store" });

const coursePath = (course: string) => `/api/courses/${encodeURIComponent(course)}`;
const lessonPath = (course: string, lesson: string) =>
  `${coursePath(course)}/lessons/${encodeURIComponent(lesson)}`;

/** Everything under this key holds progress; a progress change invalidates all of it. */
export const LEARN_ROOT_KEY = ["learn"] as const;

export const lessonHref = (ref: Pick<LessonRefDto, "courseSlug" | "slug">) =>
  `/learn/${ref.courseSlug}/${ref.slug}`;

export function coursesQuery(viewerId: string | null) {
  return queryOptions({
    queryKey: [...LEARN_ROOT_KEY, "courses", viewerId],
    queryFn: ({ signal }) => get<CourseSummaryDto[]>("/api/courses", signal),
  });
}

export function courseQuery(course: string, viewerId: string | null) {
  return queryOptions({
    queryKey: [...LEARN_ROOT_KEY, "course", course, viewerId],
    queryFn: ({ signal }) => get<CourseDto>(coursePath(course), signal),
  });
}

export function lessonQuery(course: string, lesson: string, viewerId: string | null) {
  return queryOptions({
    queryKey: [...LEARN_ROOT_KEY, "lesson", course, lesson, viewerId],
    queryFn: ({ signal }) => get<LessonDto>(lessonPath(course, lesson), signal),
  });
}

export function setLessonProgress(course: string, lesson: string, completed: boolean) {
  return apiFetch<LessonProgressDto>(`${lessonPath(course, lesson)}/progress`, {
    method: completed ? "PUT" : "DELETE",
  });
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "45 min" or "1 h 10 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
}

const MAX_DESCRIPTION_LENGTH = 160;

/** The first paragraph of a Markdown summary as plain text, cut to a meta description length. */
export function plainSummary(markdown: string): string {
  const first = markdown.split(/\n\s*\n/)[0] ?? "";
  const text = first
    // A link or image keeps its text and loses its target: "[text](url)" reads "text".
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>[\]$]/g, "")
    .trim();
  return text.length > MAX_DESCRIPTION_LENGTH
    ? `${text.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`
    : text;
}
