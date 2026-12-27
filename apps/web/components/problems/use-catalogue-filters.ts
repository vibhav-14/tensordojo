import { useCallback, useMemo } from "react";
import { usePathname } from "next/navigation";
import { useUrlSearch } from "@/lib/url-search";
import { filtersToSearch, parseFilters, type CatalogueFilters } from "./filters";

export type FilterPatch = Partial<Omit<CatalogueFilters, "page">>;

export interface ChangeOptions {
  /** Replace the current history entry instead of adding one (a search typed in pauses). */
  replace?: boolean;
}

/**
 * The catalogue's filters, which live in the URL: changes go through history.pushState
 * (replaceState while a search is being typed), which Next.js syncs into useSearchParams
 * without a server round trip, so links are shareable and back/forward steps through
 * earlier filters.
 */
export function useCatalogueFilters() {
  const searchParams = useUrlSearch();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);

  const hrefFor = useCallback(
    (next: CatalogueFilters) => {
      const search = filtersToSearch(next);
      return search ? `${pathname}?${search}` : pathname;
    },
    [pathname],
  );
  const navigate = useCallback(
    (next: CatalogueFilters, { replace = false }: ChangeOptions = {}) => {
      if (replace) window.history.replaceState(null, "", hrefFor(next));
      else window.history.pushState(null, "", hrefFor(next));
    },
    [hrefFor],
  );
  // Any filter change starts again from the first page.
  const changeFilters = useCallback(
    (patch: FilterPatch, options?: ChangeOptions) =>
      navigate({ ...filters, ...patch, page: 1 }, options),
    [filters, navigate],
  );
  return { filters, hrefFor, navigate, changeFilters };
}
