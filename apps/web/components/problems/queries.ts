import type { ProblemListDto, TagDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { filtersToSearch, type CatalogueFilters } from "./filters";

// Tags change only when content is re-seeded.
const TAGS_STALE_MS = 5 * 60_000;

/**
 * `cookie` forwards the visitor's session when a server component renders the page, so the
 * solved flags are theirs; in the browser the cookie travels with the request on its own.
 */
export function problemListQuery(filters: CatalogueFilters, cookie?: string) {
  const search = filtersToSearch(filters);
  return queryOptions({
    queryKey: ["problems", "list", search],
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
