import type { CompanyDto, ProblemListDto, TagDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { filtersToSearch, type CatalogueFilters } from "./filters";

// Tags and companies change only when content is re-seeded or a contest hides or shows a problem.
const CONTENT_STALE_MS = 5 * 60_000;

/** The viewer's part of a query key. Keys are compared as JSON, where undefined equals null. */
export const viewerKey = (viewerId: string | null | undefined) =>
  viewerId === undefined ? { unknown: true } : viewerId;

/**
 * The solved flags belong to the signed-in user, so their id (null for a visitor) is part of
 * the key: another user on the same tab never gets this user's cached ticks. While nobody knows
 * who is asking (undefined), the answer still has the cookie owner's ticks, so it is kept apart
 * from a visitor's. `cookie`
 * forwards the session when a server component renders the page; in the browser the cookie
 * travels with the request on its own.
 */
export function problemListQuery(
  filters: CatalogueFilters,
  viewerId: string | null | undefined,
  cookie?: string,
) {
  const search = filtersToSearch(filters);
  return queryOptions({
    queryKey: ["problems", "list", viewerKey(viewerId), search],
    queryFn: ({ signal }) =>
      apiFetch<ProblemListDto>(`/api/problems${search ? `?${search}` : ""}`, {
        signal,
        cache: "no-store",
        headers: cookie ? { cookie } : undefined,
      }),
  });
}

export function tagsQuery() {
  return queryOptions({
    queryKey: ["tags"],
    queryFn: ({ signal }) => apiFetch<TagDto[]>("/api/tags", { signal }),
    staleTime: CONTENT_STALE_MS,
  });
}

export function companiesQuery() {
  return queryOptions({
    queryKey: ["companies"],
    queryFn: ({ signal }) => apiFetch<CompanyDto[]>("/api/companies", { signal }),
    staleTime: CONTENT_STALE_MS,
  });
}
