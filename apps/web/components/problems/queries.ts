import type { ProblemListDto, TagDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { filtersToSearch, type CatalogueFilters } from "./filters";

// Tags change only when content is re-seeded.
const TAGS_STALE_MS = 5 * 60_000;

/**
 * The solved flags belong to the signed-in user, so their id (null for a visitor) is part of
 * the key: another user on the same tab never gets this user's cached ticks. `cookie`
 * forwards the session when a server component renders the page; in the browser the cookie
 * travels with the request on its own.
 */
export function problemListQuery(
  filters: CatalogueFilters,
  viewerId: string | null,
  cookie?: string,
) {
  const search = filtersToSearch(filters);
  return queryOptions({
    queryKey: ["problems", "list", viewerId, search],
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
    staleTime: TAGS_STALE_MS,
  });
}
