import type { Metadata } from "next";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ContestPage } from "@/components/contests/contest-page";
import { loadContest, prefetchContest } from "./contest-loader";

export async function generateMetadata({
  params,
}: PageProps<"/compete/[slug]">): Promise<Metadata> {
  const contest = await loadContest((await params).slug);
  return { title: contest.title, description: `${contest.title}: a timed TensorDojo contest.` };
}

export default async function ContestRoute({ params }: PageProps<"/compete/[slug]">) {
  const { slug } = await params;
  const { queryClient, viewerId } = await prefetchContest(slug);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ContestPage slug={slug} serverViewerId={viewerId} />
    </HydrationBoundary>
  );
}
