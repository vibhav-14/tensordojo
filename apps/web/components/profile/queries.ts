import type { LeaderboardDto, PublicProfileDto, UsernameUpdateDto } from "@tensordojo/shared";
import { apiFetch } from "@/lib/api";

interface ServerFetchOptions {
  /** The visitor's Cookie header, when a server component renders the page. */
  cookie?: string;
}

const withCookie = (cookie?: string) => (cookie ? { cookie } : undefined);

export function fetchProfile(username: string): Promise<PublicProfileDto> {
  return apiFetch<PublicProfileDto>(`/api/profiles/${encodeURIComponent(username)}`, {
    cache: "no-store",
  });
}

/** `cookie` lets the API find the viewer's own row. */
export function fetchLeaderboard(
  page: number,
  { cookie }: ServerFetchOptions = {},
): Promise<LeaderboardDto> {
  return apiFetch<LeaderboardDto>(`/api/leaderboard?page=${page}`, {
    cache: "no-store",
    headers: withCookie(cookie),
  });
}

export function updateUsername(username: string): Promise<UsernameUpdateDto> {
  return apiFetch<UsernameUpdateDto>("/api/me/username", {
    method: "PATCH",
    body: { username } satisfies UsernameUpdateDto,
  });
}
