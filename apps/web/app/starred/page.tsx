import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { starListQuery } from "@/components/engagement/queries";
import { StarredList } from "@/components/engagement/starred-list";
import { tagsQuery } from "@/components/problems/queries";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";

export const metadata: Metadata = {
  title: "Starred problems",
  description: "The problems you starred to come back to.",
};

/**
 * Signed-in only: a visitor is sent to sign in and brought back. The list is fetched here with
 * the visitor's cookie so it is on screen at first paint; if only that fetch fails, the client
 * retries and shows its own error state.
 */
export default async function StarredPage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // An unreachable API is an error (error.tsx offers a retry), not a reason to ask for sign-in.
  const viewer = await queryClient.fetchQuery(sessionPrefetchQuery(cookie));
  if (!viewer) redirect("/auth?redirect=/starred");
  await Promise.all([
    queryClient.prefetchQuery(starListQuery(viewer.id, cookie)),
    queryClient.prefetchQuery(tagsQuery()),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Starred problems</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          The problems you marked to come back to, most recent first. Unstar one once it has done
          its job.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <StarredList viewerId={viewer.id} />
      </HydrationBoundary>
    </div>
  );
}
