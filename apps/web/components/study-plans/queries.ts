import type { ProblemSummaryDto, StudyPlanDto, StudyPlanSummaryDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import type { CatalogueFilters } from "@/components/problems/filters";
import { apiFetch } from "@/lib/api";

// Plans carry the viewer's solved counts, so the viewer id (null for a visitor) is part of
// every key, as in the catalogue.

const planPath = (slug: string) => `/api/study-plans/${encodeURIComponent(slug)}`;

export function studyPlansQuery(viewerId: string | null) {
  return queryOptions({
    queryKey: ["study-plans", "list", viewerId],
    queryFn: ({ signal }) =>
      apiFetch<StudyPlanSummaryDto[]>("/api/study-plans", { signal, cache: "no-store" }),
  });
}

export function studyPlanQuery(slug: string, viewerId: string | null) {
  return queryOptions({
    queryKey: ["study-plans", "detail", slug, viewerId],
    queryFn: ({ signal }) => apiFetch<StudyPlanDto>(planPath(slug), { signal, cache: "no-store" }),
  });
}

/** The first problem of the plan, in plan order, that the viewer has not solved yet. */
export function nextUnsolved(plan: StudyPlanDto): ProblemSummaryDto | null {
  for (const section of plan.sections) {
    const problem = section.problems.find((p) => !p.solved);
    if (problem) return problem;
  }
  return null;
}

/**
 * The catalogue filters a topic page lists, so the server prefetch and the client query
 * share one cache key.
 */
export function topicFilters(tag: string): CatalogueFilters {
  return { page: 1, tag };
}
