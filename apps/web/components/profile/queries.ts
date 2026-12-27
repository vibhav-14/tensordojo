import type { LeaderboardDto, PublicProfileDto, UsernameUpdateDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export function profileQuery(username: string) {
  return queryOptions({
    queryKey: ["profile", username],
    queryFn: ({ signal }) =>
      apiFetch<PublicProfileDto>(`/api/profiles/${encodeURIComponent(username)}`, {
        signal,
        cache: "no-store",
      }),
  });
}

/** One page of the ranking, with the viewer's own row when they have one. */
export function leaderboardQuery(page: number, viewerId: string | null) {
  return queryOptions({
    queryKey: ["leaderboard", page, viewerId],
    queryFn: ({ signal }) =>
      apiFetch<LeaderboardDto>(`/api/leaderboard?page=${page}`, { signal, cache: "no-store" }),
  });
}

export function updateUsername(username: string): Promise<UsernameUpdateDto> {
  return apiFetch<UsernameUpdateDto>("/api/me/username", {
    method: "PATCH",
    body: { username } satisfies UsernameUpdateDto,
  });
}
