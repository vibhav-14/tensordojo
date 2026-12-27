import type { CompanyDto, ProblemListDto, ProblemSummaryDto, TagDto } from "@tensordojo/shared";
import type { QueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { fetchStaticFile } from "@/lib/static-file";
import type { CatalogueFilters } from "./filters";

/** Every listed problem as a visitor sees it, in catalogue order. */
export interface StaticCatalogue {
  problems: { summary: ProblemSummaryDto; company: string | null }[];
  tags: TagDto[];
  companies: CompanyDto[];
}

/** The most the API gives in one page. */
const API_PAGE_SIZE = 100;
/** The API's own page size, so both lists have the same pages. */
const PAGE_SIZE = 50;

/** All problems the API lists for `search`, page after page. */
export async function fetchProblems(
  search: Record<string, string> = {},
  signal?: AbortSignal,
): Promise<ProblemSummaryDto[]> {
  const page = (n: number) => {
    const params = new URLSearchParams({
      ...search,
      pageSize: String(API_PAGE_SIZE),
      page: String(n),
    });
    return apiFetch<ProblemListDto>(`/api/problems?${params}`, { signal, cache: "no-store" });
  };
  const first = await page(1);
  const more = Math.ceil(first.total / API_PAGE_SIZE) - 1;
  const rest = await Promise.all(Array.from({ length: more }, (_, i) => page(i + 2)));
  return [first, ...rest].flatMap((list) => list.items);
}

/** The catalogue read from the API, when the site is built. */
export async function readCatalogue(): Promise<StaticCatalogue> {
  const [problems, tags, companies] = await Promise.all([
    fetchProblems(),
    apiFetch<TagDto[]>("/api/tags"),
    apiFetch<CompanyDto[]>("/api/companies"),
  ]);
  // A problem does not say whose it is, but the list can be asked for one company's.
  const byCompany = await Promise.all(
    companies.map(async ({ name }) => {
      const own = await fetchProblems({ company: name });
      return own.map(({ slug }) => [slug, name] as const);
    }),
  );
  const companyOf = new Map(byCompany.flat());
  return {
    problems: problems.map((summary) => ({
      summary,
      company: companyOf.get(summary.slug) ?? null,
    })),
    tags,
    companies,
  };
}

/**
 * The catalogue as this build of the site has it: from its file in the browser, from the API
 * while building. Loaded at most once per page visit.
 */
export function loadCatalogue(queryClient: QueryClient): Promise<StaticCatalogue> {
  if (typeof window === "undefined") return readCatalogue();
  return queryClient.fetchQuery({
    queryKey: ["static-catalogue"],
    queryFn: ({ signal }) => fetchStaticFile<StaticCatalogue>("/data/catalogue.json", signal),
    staleTime: Infinity,
  });
}

/** What the API answers a visitor who asks for these filters (listProblems in apps/api). */
export function listForVisitor(
  { problems }: StaticCatalogue,
  { page, difficulty, tag, company, q }: CatalogueFilters,
): ProblemListDto {
  const text = q?.toLowerCase();
  const matching = problems
    .filter(
      ({ summary, company: from }) =>
        (tag === undefined || summary.tags.includes(tag)) &&
        (company === undefined || from === company) &&
        (text === undefined ||
          summary.title.toLowerCase().includes(text) ||
          summary.slug.toLowerCase().includes(text)),
    )
    .map(({ summary }) => summary);
  const count = (level: string) => matching.filter((p) => p.difficulty === level).length;
  // The counts leave the difficulty filter out.
  const shown = matching.filter((p) => difficulty === undefined || p.difficulty === difficulty);
  return {
    items: shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    pageSize: PAGE_SIZE,
    total: shown.length,
    counts: { easy: count("easy"), medium: count("medium"), hard: count("hard"), solved: 0 },
  };
}
