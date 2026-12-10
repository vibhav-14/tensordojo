import type {
  ProgrammingLanguage,
  ProblemDetailDto,
  RunRequestDto,
  RunResultDto,
  SubmissionSummaryDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// Under the catalogue's ["problems"] prefix, so invalidating that refreshes the detail too.
export const problemDetailKey = (slug: string) => ["problems", "detail", slug] as const;
export const submissionsKey = (slug: string) => ["submissions", slug] as const;

const problemPath = (slug: string) => `/api/problems/${encodeURIComponent(slug)}`;

/**
 * `cookie` forwards the visitor's session when the server component renders the page, so
 * `solved` is theirs; in the browser the cookie travels with the request on its own.
 */
export function fetchProblemDetail(
  slug: string,
  { cookie, signal }: { cookie?: string; signal?: AbortSignal } = {},
): Promise<ProblemDetailDto> {
  return apiFetch<ProblemDetailDto>(problemPath(slug), {
    signal,
    cache: "no-store",
    headers: cookie ? { cookie } : undefined,
  });
}

export function problemDetailQuery(slug: string) {
  return queryOptions({
    queryKey: problemDetailKey(slug),
    queryFn: ({ signal }) => fetchProblemDetail(slug, { signal }),
  });
}

/** The signed-in user's latest submissions; only enabled once we know who that is. */
export function submissionsQuery(slug: string, enabled: boolean) {
  return queryOptions({
    queryKey: submissionsKey(slug),
    queryFn: ({ signal }) =>
      apiFetch<SubmissionSummaryDto[]>(`${problemPath(slug)}/submissions`, { signal }),
    enabled,
  });
}

export function runCode(
  slug: string,
  body: RunRequestDto,
  signal: AbortSignal,
): Promise<RunResultDto> {
  return apiFetch<RunResultDto>(`${problemPath(slug)}/run`, { method: "POST", body, signal });
}

/** `language` is sent only for program problems; the API defaults to the problem's first. */
export function submitCode(
  slug: string,
  code: string,
  language?: ProgrammingLanguage,
): Promise<SubmitResultDto> {
  return apiFetch<SubmitResultDto>(`${problemPath(slug)}/submit`, {
    method: "POST",
    body: language ? { code, language } : { code },
  });
}
