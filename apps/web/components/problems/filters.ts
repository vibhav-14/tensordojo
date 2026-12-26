import type { Difficulty } from "@tensordojo/shared";

/** The catalogue filters as they live in the page URL. `page` is 1-based. */
export interface CatalogueFilters {
  page: number;
  difficulty?: Difficulty;
  tag?: string;
  company?: string;
  q?: string;
  status?: "solved" | "unsolved";
}

export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];
const STATUSES = ["solved", "unsolved"] as const;
const COMPANY_NAME = /^[A-Za-z0-9][A-Za-z0-9 &.-]*$/;
const TAG_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// The API's limits on the page number, the tag slug, the company name and the search text.
const MAX_PAGE = 10_000;
const MAX_TAG_LENGTH = 64;
const MAX_COMPANY_LENGTH = 40;
export const MAX_SEARCH_LENGTH = 100;

function oneOf<T extends string>(values: readonly T[], value: string | null): T | undefined {
  return values.find((v) => v === value);
}

/**
 * Reads filters from a query string. A hand-edited or stale URL must still render a page, so
 * a value the API would reject is dropped instead of producing an error.
 */
export function parseFilters(params: Pick<URLSearchParams, "get">): CatalogueFilters {
  const page = Number(params.get("page"));
  const tag = params.get("tag");
  const company = params.get("company");
  const q = params.get("q")?.replaceAll("\0", "").trim().slice(0, MAX_SEARCH_LENGTH);
  return {
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    difficulty: oneOf(DIFFICULTIES, params.get("difficulty")),
    tag: tag && tag.length <= MAX_TAG_LENGTH && TAG_SLUG.test(tag) ? tag : undefined,
    company:
      company && company.length <= MAX_COMPANY_LENGTH && COMPANY_NAME.test(company)
        ? company
        : undefined,
    q: q || undefined,
    status: oneOf(STATUSES, params.get("status")),
  };
}

/** A server component's `searchParams` as URLSearchParams (the first value of a repeated key). */
export function toSearchParams(
  record: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }
  return params;
}

/**
 * The canonical query string for a set of filters, used for both the page URL and the API
 * request, so equal filters always give the same URL and the same query cache key.
 */
export function filtersToSearch(filters: CatalogueFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.company) params.set("company", filters.company);
  if (filters.status) params.set("status", filters.status);
  if (filters.page > 1) params.set("page", String(filters.page));
  return params.toString();
}
