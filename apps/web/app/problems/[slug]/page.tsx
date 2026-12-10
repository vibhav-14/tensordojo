import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { fetchProblemDetail, problemDetailKey } from "@/components/workspace/queries";
import { Workspace } from "@/components/workspace/workspace";
import { ApiError } from "@/lib/api";

/**
 * One fetch per request, shared by generateMetadata and the page, with the visitor's cookie
 * forwarded so `solved` is theirs. A missing problem renders this segment's not-found page;
 * any other failure reaches error.tsx.
 */
const loadProblem = cache(async (slug: string) => {
  const cookie = (await headers()).get("cookie") ?? undefined;
  try {
    return await fetchProblemDetail(slug, { cookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: PageProps<"/problems/[slug]">): Promise<Metadata> {
  const problem = await loadProblem((await params).slug);
  return {
    title: problem.title,
    description:
      problem.kind === "program"
        ? "Write a program that reads stdin and writes stdout, and check it against the tests in your browser."
        : `Implement ${problem.functionName} in Python and check it against the tests in your browser.`,
  };
}

export default async function ProblemPage({ params }: PageProps<"/problems/[slug]">) {
  const { slug } = await params;
  const problem = await loadProblem(slug);
  const queryClient = new QueryClient();
  queryClient.setQueryData(problemDetailKey(slug), problem);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {/* Keyed so moving to another problem starts with that problem's code and cases. */}
      <Workspace key={slug} slug={slug} />
    </HydrationBoundary>
  );
}
