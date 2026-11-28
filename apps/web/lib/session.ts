"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { apiFetch } from "./api";

/** The signed-in user as the API sends it (SessionUser in apps/api/src/env.ts). */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  username: string | null;
  plan: "free" | "pro";
}

export const SESSION_QUERY_KEY = ["me"] as const;

/** Fetches the signed-in user, or null for a visitor. */
function fetchSessionUser(signal?: AbortSignal): Promise<SessionUser | null> {
  // /api/session answers 200 with null for visitors; /api/me would 401 and log a
  // failed request in the browser console on every page.
  return apiFetch<SessionUser | null>("/api/session", { signal });
}

/**
 * Who is signed in. `user` is null for visitors and while loading; check `isLoading` before
 * treating null as signed out. If the API cannot be reached the visitor is shown as signed out.
 */
export function useSession(): { user: SessionUser | null; isLoading: boolean } {
  const { data, isPending } = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: ({ signal }) => fetchSessionUser(signal),
  });
  return { user: data ?? null, isLoading: isPending };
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
