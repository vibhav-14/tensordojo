import type {
  ProgrammingLanguage,
  PracticeTestsDto,
  ProblemDetailDto,
  RunRequestDto,
  RunResultDto,
  SubmissionSummaryDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { fetchStaticFile } from "@/lib/static-file";

// Under the catalogue's ["problems"] prefix, so invalidating that refreshes the detail too.
/** Every viewer's copy of a problem. */
export const problemDetailKey = (slug: string) => ["problems", "detail", slug] as const;
/** Every viewer's submissions for a problem. */
export const submissionsKey = (slug: string) => ["submissions", slug] as const;

export const problemPath = (slug: string) => `/api/problems/${encodeURIComponent(slug)}`;

/** It holds the viewer's solved mark, so their id (null for a visitor) is part of the key. */
export function problemDetailQuery(slug: string, viewerId: string | null) {
  return queryOptions({
    queryKey: [...problemDetailKey(slug), viewerId] as const,
    queryFn: ({ signal }) =>
      apiFetch<ProblemDetailDto>(problemPath(slug), { signal, cache: "no-store" }),
  });
}

/** A small file; Run then goes on with the site's own copy. */
const PRACTICE_TESTS_TIMEOUT_MS = 10_000;
// As long as the API lets caches keep them, so a page left open notices a contest closing them.
const PRACTICE_TESTS_STALE_MS = 60_000;

/**
 * The tests a browser runs by itself; its own key prefix, so solving does not refetch them. A
 * visitor's come from the site's own files, as their page does. A learner's come from the API,
 * which will check them again when it saves the result.
 */
export function practiceTestsQuery(slug: string, visitor: boolean) {
  return queryOptions({
    queryKey: ["practice-tests", slug, visitor] as const,
    queryFn: ({ signal }) =>
      visitor
        ? fetchStaticFile<PracticeTestsDto>(`/data/tests/${slug}.json`, signal)
        : apiFetch<PracticeTestsDto>(`${problemPath(slug)}/tests`, {
            signal,
            timeoutMs: PRACTICE_TESTS_TIMEOUT_MS,
          }),
    staleTime: PRACTICE_TESTS_STALE_MS,
  });
}

/** A learner's latest submissions; not fetched for a visitor (null). */
export function submissionsQuery(slug: string, viewer: string | null) {
  return queryOptions({
    queryKey: [...submissionsKey(slug), viewer] as const,
    queryFn: ({ signal }) =>
      apiFetch<SubmissionSummaryDto[]>(`${problemPath(slug)}/submissions`, { signal }),
    enabled: viewer !== null,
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
