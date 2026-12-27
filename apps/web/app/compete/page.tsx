import type { Metadata } from "next";
import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { contestArt } from "@/components/art/course-art";
import { Cover } from "@/components/art/cover";
import { ContestList } from "@/components/contests/contest-list";
import { contestsQuery } from "@/components/contests/queries";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";

export const metadata: Metadata = {
  title: "Compete",
  description: "Timed TensorDojo contests with a live ICPC-style scoreboard.",
};

/**
 * Renders the contests on the server with the visitor's cookie forwarded, so registrations are
 * right on first paint, then hands the data to TanStack Query. A failed prefetch is not fatal:
 * the client fetches again and shows its own error state with a retry.
 */
export default async function CompetePage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  // The list's cache key holds the viewer id, so the session has to be known first.
  const viewer = await queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => null);
  await queryClient.prefetchQuery(contestsQuery(viewer?.id ?? null, cookie));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
      <Cover art={contestArt}>
        <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] sm:text-5xl">
          Compete
        </h1>
        <p className="max-w-[60ch] text-lg leading-snug text-pretty">
          Timed rounds over a fresh set of problems. Register before the start, solve as many as you
          can, and watch the live scoreboard: fewer wrong tries and faster answers rank higher.
        </p>
      </Cover>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ContestList serverViewerId={viewer?.id ?? null} />
      </HydrationBoundary>
    </div>
  );
}
