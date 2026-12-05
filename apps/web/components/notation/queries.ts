import type { NotationEntryDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

/** The API's limit on a search; longer text in a URL is cut rather than answered with a 400. */
export const MAX_SEARCH_LENGTH = 100;
const CATEGORY_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface NotationFilters {
  q?: string;
  category?: string;
}

/** The filters a URL asks for, dropping values the API would reject. */
export function parseNotationFilters(params: URLSearchParams): NotationFilters {
  const q = params.get("q")?.replaceAll("\u0000", "").trim().slice(0, MAX_SEARCH_LENGTH);
  const category = params.get("category") ?? "";
  return {
    q: q || undefined,
    category: CATEGORY_SLUG.test(category) ? category : undefined,
  };
}

/** The canonical query string for both the page URL and the API, without the "?". */
export function notationSearch({ q, category }: NotationFilters): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  return params.toString();
}

// Notation holds nothing about the viewer, so the filters alone are the cache key.
export function notationQuery(filters: NotationFilters) {
  const search = notationSearch(filters);
  return queryOptions({
    queryKey: ["notation", filters.q ?? "", filters.category ?? ""],
    queryFn: ({ signal }) =>
      apiFetch<NotationEntryDto[]>(`/api/notation${search ? `?${search}` : ""}`, {
        signal,
        cache: "no-store",
      }),
  });
}

/** "linear-algebra" -> "Linear algebra"; also names a card after its slug. */
export function humanize(slug: string): string {
  const words = slug.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Distinct categories in the order the entries list them. */
export function categoriesOf(entries: readonly NotationEntryDto[]): string[] {
  return [...new Set(entries.map((e) => e.category))];
}
