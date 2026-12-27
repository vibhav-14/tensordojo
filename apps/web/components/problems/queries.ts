import type { CompanyDto, ProblemListDto, TagDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { filtersToSearch, type CatalogueFilters } from "./filters";
import { listForVisitor, loadCatalogue } from "./static-catalogue";

/**
 * The solved flags belong to the signed-in user, so their id (null for a visitor) is part of
 * the key: another user on the same tab never gets this user's cached ticks. A visitor's list
 * is filtered here, from the catalogue this build of the site carries.
 */
export function problemListQuery(filters: CatalogueFilters, viewerId: string | null) {
  const search = filtersToSearch(filters);
  return queryOptions({
    queryKey: ["problems", "list", viewerId, search],
    queryFn: async ({ client, signal }) => {
      if (viewerId === null) return listForVisitor(await loadCatalogue(client), filters);
      const path = `/api/problems${search ? `?${search}` : ""}`;
      return apiFetch<ProblemListDto>(path, { signal, cache: "no-store" });
    },
  });
}

// Tags and companies change with the content, which is released together with the site.

export function tagsQuery() {
  return queryOptions({
    queryKey: ["tags"],
    queryFn: async ({ client }): Promise<TagDto[]> => (await loadCatalogue(client)).tags,
    staleTime: Infinity,
  });
}

export function companiesQuery() {
  return queryOptions({
    queryKey: ["companies"],
    queryFn: async ({ client }): Promise<CompanyDto[]> => (await loadCatalogue(client)).companies,
    staleTime: Infinity,
  });
}
