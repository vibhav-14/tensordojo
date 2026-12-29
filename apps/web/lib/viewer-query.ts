"use client";

import {
  useQuery,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useSession } from "./session";
import { useMaybeSignedIn } from "./signed-in";

export type ViewerQueryResult<T> = UseQueryResult<T> & {
  /**
   * Whose copy `data` is: a signed-in learner's id, or null for a visitor's. Undefined when the
   * visitors' copy stands in for a learner's own that is on its way or did not load: show neither
   * their marks (they would be missing) nor an invitation to sign in.
   */
  viewerId: string | null | undefined;
};

/**
 * A query whose answer holds the viewer's own marks (solved, completed), on a page built for
 * visitors. The page brings the visitors' copy with it, which is all a visitor ever needs, so
 * they never call the API for it. A signed-in learner sees that copy until their own arrives,
 * and keeps it if that fails.
 *
 * `optionsFor` gives the query for a viewer: their id must be part of its key.
 */
export function useViewerQuery<T, K extends QueryKey>(
  optionsFor: (viewerId: string | null) => UseQueryOptions<T, Error, T, K>,
): ViewerQueryResult<T> {
  const { viewerId, isError } = useSession();
  const unknown = isError && viewerId === undefined;
  const hydrating = useMaybeSignedIn() === undefined;
  const visitors = useQuery({
    ...optionsFor(null),
    staleTime: Infinity,
    // A signed-in learner has no use for it beyond what the page brings, unless we cannot find
    // out who they are.
    enabled: viewerId === null || unknown,
  });
  const own = useQuery({ ...optionsFor(viewerId ?? ""), enabled: typeof viewerId === "string" });
  // The built page is the visitors'.
  if (viewerId === null || hydrating) return { ...visitors, viewerId: null };
  if (own.data !== undefined) return { ...own, viewerId };
  // With neither, `own` says what is happening, unless there is nobody to ask for.
  // A placeholder answers another question (the list before a filter), so it does not stand in.
  const standsIn = visitors.data !== undefined && !visitors.isPlaceholderData;
  const shown = standsIn || unknown ? visitors : own;
  // Without data there is nobody's copy to mistake, and the page may say whose is missing.
  return { ...shown, viewerId: shown === own ? viewerId : undefined };
}
