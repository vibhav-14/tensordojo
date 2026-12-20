import type {
  ContestDetailDto,
  ContestListDto,
  ContestRegistrationDto,
  ContestScoreboardDto,
  IntegrityEventInput,
  IntegrityEventsStoredDto,
  ProgrammingLanguage,
  SubmitResultDto,
} from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// The list and detail carry the viewer's registration, so the viewer id (null for a visitor)
// is part of their keys. The scoreboard is the same for everyone. `cookie` forwards the session
// when a server component renders the page; in the browser the cookie travels on its own.

/** How often an open contest page refreshes the scoreboard (the API caches it for 5 s). */
export const SCOREBOARD_POLL_MS = 20_000;
/** How often an open contest page refreshes solve counts and the server's clock. */
export const DETAIL_POLL_MS = 30_000;

export const CONTESTS_PREFIX = ["contests"] as const;

const contestPath = (slug: string) => `/api/contests/${encodeURIComponent(slug)}`;

interface FetchOptions {
  cookie?: string;
  signal?: AbortSignal;
}

const forwarded = ({ cookie, signal }: FetchOptions) => ({
  signal,
  cache: "no-store" as const,
  headers: cookie ? { cookie } : undefined,
});

export function contestsQuery(viewerId: string | null, cookie?: string) {
  return queryOptions({
    queryKey: [...CONTESTS_PREFIX, "list", viewerId],
    queryFn: ({ signal }) =>
      apiFetch<ContestListDto>("/api/contests", forwarded({ cookie, signal })),
  });
}

export function fetchContest(slug: string, options: FetchOptions = {}): Promise<ContestDetailDto> {
  return apiFetch<ContestDetailDto>(contestPath(slug), forwarded(options));
}

export function contestQuery(slug: string, viewerId: string | null) {
  return queryOptions({
    queryKey: [...CONTESTS_PREFIX, "detail", slug, viewerId],
    queryFn: ({ signal }) => fetchContest(slug, { signal }),
    refetchInterval: DETAIL_POLL_MS,
  });
}

export function scoreboardQuery(slug: string) {
  return queryOptions({
    queryKey: [...CONTESTS_PREFIX, "scoreboard", slug],
    queryFn: ({ signal }) =>
      apiFetch<ContestScoreboardDto>(`${contestPath(slug)}/scoreboard`, { signal }),
    refetchInterval: SCOREBOARD_POLL_MS,
  });
}

export function registerForContest(slug: string): Promise<ContestRegistrationDto> {
  return apiFetch<ContestRegistrationDto>(`${contestPath(slug)}/register`, { method: "POST" });
}

/** The body is the problem submit's own, so `language` is sent for a program problem only. */
export function submitContestCode(
  slug: string,
  label: string,
  code: string,
  language?: ProgrammingLanguage,
): Promise<SubmitResultDto> {
  return apiFetch<SubmitResultDto>(
    `${contestPath(slug)}/problems/${encodeURIComponent(label)}/submit`,
    { method: "POST", body: language ? { code, language } : { code } },
  );
}

/**
 * Sends a rated contest's integrity events. `keepalive` lets the request finish after the tab
 * is hidden or closed; it stays a CORS JSON request, so another site cannot forge one.
 */
export function sendIntegrityEvents(
  slug: string,
  events: IntegrityEventInput[],
  { keepalive }: { keepalive: boolean },
): Promise<IntegrityEventsStoredDto> {
  return apiFetch<IntegrityEventsStoredDto>(`${contestPath(slug)}/integrity-events`, {
    method: "POST",
    body: { events },
    keepalive,
  });
}
