import type {
  NoteDto,
  ProblemOfTheDayDto,
  StarredProblemDto,
  StarStateDto,
} from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api";

/**
 * Stands in for the viewer's id when the session lookup failed: the request is sent anyway and
 * the API decides (a 401 then shows the sign-in prompt), as Run does in the workspace.
 */
export const UNKNOWN_VIEWER = "unknown-viewer";

/** GET /api/me/stars returns at most this many (MAX_STARS_LISTED in apps/api). */
export const STARRED_LIST_LIMIT = 200;

/** True when the API said the caller is not signed in. */
export function isAuthRequired(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

// Stars and notes belong to the signed-in user, so the viewer's id is part of every key: a
// different user in the same tab never sees this one's cached state.
export const starsRootKey = (viewerId: string) => ["stars", viewerId] as const;
export const starListKey = (viewerId: string) => ["stars", viewerId, "list"] as const;
export const starStateKey = (viewerId: string, slug: string) =>
  ["stars", viewerId, "state", slug] as const;
export const noteKey = (viewerId: string, slug: string) => ["notes", viewerId, slug] as const;

// The landing page must render even when the API is slow; past this the card is left out.
const POTD_TIMEOUT_MS = 2_000;

const problemPath = (slug: string) => `/api/problems/${encodeURIComponent(slug)}`;

interface ServerFetchOptions {
  /** The visitor's Cookie header, when called from a server component. */
  cookie?: string;
  signal?: AbortSignal;
}

export function fetchStars({ cookie, signal }: ServerFetchOptions = {}) {
  return apiFetch<StarredProblemDto[]>("/api/me/stars", {
    signal,
    cache: "no-store",
    headers: cookie ? { cookie } : undefined,
  });
}

/** The viewer's starred problems, newest first; `cookie` only when prefetched on the server. */
export function starListQuery(viewerId: string, cookie?: string) {
  return queryOptions({
    queryKey: starListKey(viewerId),
    queryFn: ({ signal }) => fetchStars({ cookie, signal }),
  });
}

export function starStateQuery(viewerId: string, slug: string) {
  return queryOptions({
    queryKey: starStateKey(viewerId, slug),
    queryFn: ({ signal }) => apiFetch<StarStateDto>(`${problemPath(slug)}/star`, { signal }),
  });
}

export function setStar(slug: string, starred: boolean): Promise<StarStateDto> {
  return apiFetch<StarStateDto>(`${problemPath(slug)}/star`, {
    method: starred ? "PUT" : "DELETE",
  });
}

export function noteQuery(viewerId: string, slug: string) {
  return queryOptions({
    queryKey: noteKey(viewerId, slug),
    queryFn: ({ signal }) => apiFetch<NoteDto>(`${problemPath(slug)}/note`, { signal }),
    // The editor owns the note once loaded; a background refetch would fight the user's typing.
    staleTime: Infinity,
  });
}

// Browsers refuse keepalive requests whose bodies add up to more than 64 KiB; leave headroom.
const KEEPALIVE_MAX_BODY_BYTES = 60 * 1024;

/**
 * `keepalive` lets a save started while the page unloads finish after it is gone. A note too
 * large for a keepalive request is sent normally, which still works when the tab is only hidden.
 */
export function saveNote(slug: string, content: unknown, { keepalive = false } = {}) {
  const body = { content };
  const small = new Blob([JSON.stringify(body)]).size <= KEEPALIVE_MAX_BODY_BYTES;
  return apiFetch<NoteDto>(`${problemPath(slug)}/note`, {
    method: "PUT",
    body,
    keepalive: keepalive && small,
  });
}

/** Today's problem for the visitor whose cookie is forwarded, or null if the API is unavailable. */
export async function fetchProblemOfTheDay(cookie?: string): Promise<ProblemOfTheDayDto | null> {
  try {
    return await apiFetch<ProblemOfTheDayDto>("/api/potd", {
      cache: "no-store",
      timeoutMs: POTD_TIMEOUT_MS,
      headers: cookie ? { cookie } : undefined,
    });
  } catch (error) {
    // A 404 only means there is no problem to pick yet (an empty catalogue), not an outage.
    if (!(error instanceof ApiError && error.status === 404)) {
      console.warn("problem of the day unavailable", error);
    }
    return null;
  }
}
