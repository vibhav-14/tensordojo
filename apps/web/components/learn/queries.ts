import type {
  CourseDto,
  CourseSummaryDto,
  LessonDto,
  LessonProgressDto,
  LessonRefDto,
} from "@tensordojo/shared";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { apiFetch } from "@/lib/api";

// Courses and lessons carry the viewer's progress, so the viewer id (null for a visitor) is
// the last element of every key. `cookie` forwards the session when a server component
// renders the page; in the browser the cookie travels with the request on its own.

interface FetchOptions {
  cookie?: string;
  signal?: AbortSignal;
}

const get = <T>(path: string, { cookie, signal }: FetchOptions) =>
  apiFetch<T>(path, { signal, cache: "no-store", headers: cookie ? { cookie } : undefined });

const coursePath = (course: string) => `/api/courses/${encodeURIComponent(course)}`;
const lessonPath = (course: string, lesson: string) =>
  `${coursePath(course)}/lessons/${encodeURIComponent(lesson)}`;

/** Everything under this key holds progress; a progress change invalidates all of it. */
export const LEARN_ROOT_KEY = ["learn"] as const;

export const lessonHref = (ref: Pick<LessonRefDto, "courseSlug" | "slug">) =>
  `/learn/${ref.courseSlug}/${ref.slug}`;

export const fetchCourses = (options: FetchOptions = {}) =>
  get<CourseSummaryDto[]>("/api/courses", options);

export const fetchCourse = (course: string, options: FetchOptions = {}) =>
  get<CourseDto>(coursePath(course), options);

export const fetchLesson = (course: string, lesson: string, options: FetchOptions = {}) =>
  get<LessonDto>(lessonPath(course, lesson), options);

export function coursesQuery(viewerId: string | null, cookie?: string) {
  return queryOptions({
    queryKey: [...LEARN_ROOT_KEY, "courses", viewerId],
    queryFn: ({ signal }) => fetchCourses({ signal, cookie }),
  });
}

export function courseQuery(course: string, viewerId: string | null, cookie?: string) {
  return queryOptions({
    queryKey: [...LEARN_ROOT_KEY, "course", course, viewerId],
    queryFn: ({ signal }) => fetchCourse(course, { signal, cookie }),
  });
}

export function lessonQuery(course: string, lesson: string, viewerId: string | null) {
  return queryOptions({
    queryKey: [...LEARN_ROOT_KEY, "lesson", course, lesson, viewerId],
    queryFn: ({ signal }) => fetchLesson(course, lesson, { signal }),
  });
}

/**
 * keepPreviousData for these per-viewer queries: the last copy stays on screen while the next
 * loads only when it is the same viewer's, so a sign-in or sign-out never shows another
 * viewer's progress.
 */
export function sameViewerPlaceholder(viewerId: string | null) {
  return <T>(previous: T | undefined, previousQuery?: { queryKey: readonly unknown[] }) =>
    previousQuery?.queryKey.at(-1) === viewerId ? previous : undefined;
}

/**
 * The viewer a server page renders for: their id, null for a visitor, or undefined when the
 * session lookup failed. Then the page must not cache what it fetched with the cookie: the key
 * would file a signed-in copy under "visitor".
 */
export async function prefetchViewerId(
  queryClient: QueryClient,
  cookie: string | undefined,
): Promise<string | null | undefined> {
  try {
    return (await queryClient.fetchQuery(sessionPrefetchQuery(cookie)))?.id ?? null;
  } catch {
    return undefined;
  }
}

export function setLessonProgress(course: string, lesson: string, completed: boolean) {
  return apiFetch<LessonProgressDto>(`${lessonPath(course, lesson)}/progress`, {
    method: completed ? "PUT" : "DELETE",
  });
}

/** The first lesson in reading order the viewer has not completed, or null once all are. */
export function firstUnfinished(course: CourseDto): LessonRefDto | null {
  for (const courseModule of course.modules) {
    const found = courseModule.lessons.find((l) => !l.completed);
    if (found) return { courseSlug: course.slug, slug: found.slug, title: found.title };
  }
  return null;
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
