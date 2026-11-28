"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchSessionUser, SESSION_QUERY_KEY, type SessionUser } from "./session-shared";

export { fetchSessionUser, SESSION_QUERY_KEY, type SessionUser } from "./session-shared";

/**
 * Who is signed in. `user` is null for visitors and while loading; check `isLoading` before
 * treating null as signed out. If the API cannot be reached the visitor is shown as signed out
 * and `isError` is true: `user` being null then says nothing about who this is.
 */
export function useSession(): { user: SessionUser | null; isLoading: boolean; isError: boolean } {
  const { data, isPending, isError } = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: ({ signal }) => fetchSessionUser({ signal }),
  });
  return { user: data ?? null, isLoading: isPending, isError };
}

/**
 * Call after signing in: marks every cached query stale (problem lists fetched while signed
 * out have no solved ticks, for instance) and refetches the ones on screen, the session first.
 */
export function useAfterSignIn(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries(), [queryClient]);
}

/**
 * Call after signing out: drops every cached result, so nothing of the previous user stays
 * in memory for whoever uses the browser next, and refetches what is on screen as a visitor.
 */
export function useAfterSignOut(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.resetQueries(), [queryClient]);
}
