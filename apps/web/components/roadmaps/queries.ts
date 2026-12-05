import type { LessonRefDto, RoadmapDto, RoadmapSummaryDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// Roadmaps carry the viewer's progress, so the viewer id (null for a visitor) is part of every
// key, as for study plans. `cookie` forwards the session when a server component renders the
// page; in the browser the cookie travels with the request on its own.

const roadmapPath = (slug: string) => `/api/roadmaps/${encodeURIComponent(slug)}`;

export function roadmapsQuery(viewerId: string | null, cookie?: string) {
  return queryOptions({
    queryKey: ["roadmaps", "list", viewerId],
    queryFn: ({ signal }) =>
      apiFetch<RoadmapSummaryDto[]>("/api/roadmaps", {
        signal,
        cache: "no-store",
        headers: cookie ? { cookie } : undefined,
      }),
  });
}

export function fetchRoadmap(
  slug: string,
  { cookie, signal }: { cookie?: string; signal?: AbortSignal } = {},
): Promise<RoadmapDto> {
  return apiFetch<RoadmapDto>(roadmapPath(slug), {
    signal,
    cache: "no-store",
    headers: cookie ? { cookie } : undefined,
  });
}

export function roadmapQuery(slug: string, viewerId: string | null) {
  return queryOptions({
    queryKey: ["roadmaps", "detail", slug, viewerId],
    queryFn: ({ signal }) => fetchRoadmap(slug, { signal }),
  });
}

/**
 * Lesson links are not prefetched on sight: the topic map lists every lesson (hundreds once
 * the curriculum is written), so viewport prefetching would fetch most of them at once.
 */
export const LESSON_PREFETCH = false;

/** Where a lesson lives in the courses section. */
export function lessonHref(lesson: Pick<LessonRefDto, "courseSlug" | "slug">): string {
  return `/learn/${encodeURIComponent(lesson.courseSlug)}/${encodeURIComponent(lesson.slug)}`;
}

/** The first lesson of the roadmap, in path order, that the viewer has not completed yet. */
export function nextLesson(
  roadmap: RoadmapDto,
): RoadmapDto["steps"][number]["lessons"][number] | null {
  for (const step of roadmap.steps) {
    const lesson = step.lessons.find((l) => !l.completed);
    if (lesson) return lesson;
  }
  return null;
}

const SECTION_LABELS: Record<RoadmapSummaryDto["section"], string> = {
  learn: "Learn",
  build: "Build",
  both: "Learn and build",
};

export const sectionLabel = (section: RoadmapSummaryDto["section"]) => SECTION_LABELS[section];
