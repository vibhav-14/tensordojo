"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { apiFetch } from "./api";
import { signedInMayHaveChanged, useMaybeSignedIn } from "./signed-in";

/** The signed-in user as the API sends it (SessionUser in apps/api/src/env.ts). */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  username: string | null;
  plan: "free" | "pro";
}

export const SESSION_QUERY_KEY = ["me"] as const;

// /api/session answers 200 with null for visitors; /api/me would 401 and log a failed request in
// the browser console on every page.
const fetchSessionUser = (signal?: AbortSignal) =>
  apiFetch<SessionUser | null>("/api/session", { signal, cache: "no-store" });

export interface Session {
  user: SessionUser | null;
  isLoading: boolean;
  isError: boolean;
  /** `user`'s id, null for a visitor, or undefined while we do not know or cannot find out. */
  viewerId: string | null | undefined;
}

/**
 * Who is signed in. `user` is null for visitors and while loading; check `isLoading` before
 * treating null as signed out. If the API cannot be reached the visitor is shown as signed out
 * and `isError` is true: `user` being null then says nothing about who this is.
 *
 * A browser without the signed-in cookie is a visitor's, and the API is not asked. A built page is
 * loading until it has hydrated.
 */
export function useSession(): Session {
  const maybeSignedIn = useMaybeSignedIn();
  const { data, isPending, isError } = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: ({ signal }) => fetchSessionUser(signal),
    enabled: maybeSignedIn === true,
  });
  if (maybeSignedIn === undefined) {
    return { user: null, isLoading: true, isError: false, viewerId: undefined };
  }
  if (!maybeSignedIn) return { user: null, isLoading: false, isError: false, viewerId: null };
  const user = data ?? null;
  const viewerId = data === undefined ? undefined : (data?.id ?? null);
  return { user, isLoading: isPending, isError, viewerId };
}

/**
 * Call after signing in: asks who that is, marks every cached query stale (problem lists fetched
 * while signed out have no solved ticks, for instance) and refetches the ones on screen.
 */
export function useAfterSignIn(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    // Whoever was here before, should their end have gone unnoticed.
    void queryClient.resetQueries({ queryKey: SESSION_QUERY_KEY });
    signedInMayHaveChanged();
    await queryClient.prefetchQuery({
      queryKey: SESSION_QUERY_KEY,
      queryFn: ({ signal }) => fetchSessionUser(signal),
      staleTime: 0,
    });
    await queryClient.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] !== SESSION_QUERY_KEY[0],
    });
  }, [queryClient]);
}

/**
 * Once somebody is no longer signed in, or somebody else is, drops every cached result, so nothing
 * of the previous user stays in memory for the next, and refetches what is on screen. That covers
 * a sign-out in another tab and an expired session; after signing out here, call
 * signedInMayHaveChanged.
 *
 * Rendered after the page, whose queries by then no longer ask for the previous user's copies.
 */
export function ForgetOnSignOut() {
  const queryClient = useQueryClient();
  const { viewerId } = useSession();
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (viewerId === undefined || viewerId === last.current) return;
    const somebodyLeft = last.current !== null;
    last.current = viewerId;
    if (!somebodyLeft) return;
    void queryClient.resetQueries({
      // Who the next one is has just been asked.
      predicate: ({ queryKey }) => viewerId === null || queryKey[0] !== SESSION_QUERY_KEY[0],
    });
  }, [queryClient, viewerId]);
  return null;
}
