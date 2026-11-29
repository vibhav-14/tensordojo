import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { PlanDetail } from "@/components/study-plans/plan-detail";
import { fetchStudyPlan, studyPlanQuery } from "@/components/study-plans/queries";
import { ApiError } from "@/lib/api";

const MAX_DESCRIPTION_LENGTH = 160;

/**
 * One fetch per request, shared by generateMetadata and the page, with the visitor's cookie
 * forwarded so the solved marks are theirs. A missing plan renders this segment's not-found
 * page; any other failure reaches the error boundary.
 */
const loadPlan = cache(async (slug: string) => {
  const cookie = (await headers()).get("cookie") ?? undefined;
  try {
    return await fetchStudyPlan(slug, { cookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

/** The first paragraph of a Markdown description as plain text, cut to a meta length. */
function plainSummary(markdown: string): string {
  const first = markdown.split(/\n\s*\n/)[0] ?? "";
  const text = first.replace(/[*_`#>[\]]/g, "").trim();
  return text.length > MAX_DESCRIPTION_LENGTH
    ? `${text.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`
    : text;
}

export async function generateMetadata({
  params,
}: PageProps<"/study-plans/[slug]">): Promise<Metadata> {
  const plan = await loadPlan((await params).slug);
  return { title: plan.title, description: plainSummary(plan.description) };
}

export default async function StudyPlanPage({ params }: PageProps<"/study-plans/[slug]">) {
  const { slug } = await params;
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const [plan, viewer] = await Promise.all([
    loadPlan(slug),
    queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => null),
  ]);
  queryClient.setQueryData(studyPlanQuery(slug, viewer?.id ?? null).queryKey, plan);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PlanDetail slug={slug} serverViewerId={viewer?.id ?? null} />
    </HydrationBoundary>
  );
}
