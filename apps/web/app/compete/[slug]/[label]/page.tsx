import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ContestSolve } from "@/components/contests/contest-solve";
import { fetchProblemDetail, problemDetailKey } from "@/components/workspace/queries";
import { ApiError } from "@/lib/api";
import { loadContest, prefetchContest } from "../contest-loader";

export async function generateMetadata({
  params,
}: PageProps<"/compete/[slug]/[label]">): Promise<Metadata> {
  const { slug, label } = await params;
  const contest = await loadContest(slug);
  const problem = contest.problems.find((p) => p.label === label);
  // Before the start the title is withheld, so only the label names the problem.
  if (!problem) return { title: contest.title };
  return {
    title: problem.title
      ? `${label}. ${problem.title} · ${contest.title}`
      : `${label} · ${contest.title}`,
  };
}

/**
 * A contest problem. Once the contest has started the problem is public, so its detail is
 * fetched like the problem page's and handed to the workspace; before the start there is only
 * the label, and the client view counts down to the start.
 */
export default async function ContestProblemRoute({
  params,
}: PageProps<"/compete/[slug]/[label]">) {
  const { slug, label } = await params;
  const { queryClient, contest, viewerId } = await prefetchContest(slug);
  const entry = contest.problems.find((p) => p.label === label);
  if (!entry) notFound();
  if (entry.slug) {
    const cookie = (await headers()).get("cookie") ?? undefined;
    try {
      queryClient.setQueryData(
        problemDetailKey(entry.slug),
        await fetchProblemDetail(entry.slug, { cookie }),
      );
    } catch (error) {
      // Still hidden: the same problem is also in another contest that has not started.
      if (error instanceof ApiError && error.status === 404) notFound();
      throw error;
    }
  }
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ContestSolve slug={slug} label={label} serverViewerId={viewerId} />
    </HydrationBoundary>
  );
}
