import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { fetchRoadmap, roadmapQuery } from "@/components/roadmaps/queries";
import { RoadmapDetail } from "@/components/roadmaps/roadmap-detail";
import { ApiError } from "@/lib/api";

const MAX_DESCRIPTION_LENGTH = 160;

/**
 * One fetch per request, shared by generateMetadata and the page, with the visitor's cookie
 * forwarded so the completed marks are theirs. A missing roadmap renders this segment's
 * not-found page; any other failure reaches the error boundary.
 */
const loadRoadmap = cache(async (slug: string) => {
  const cookie = (await headers()).get("cookie") ?? undefined;
  try {
    return await fetchRoadmap(slug, { cookie });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

/** The first paragraph of a Markdown summary as plain text, cut to a meta length. */
function plainSummary(markdown: string): string {
  const first = markdown.split(/\n\s*\n/)[0] ?? "";
  const text = first.replace(/[*_`#>[\]]/g, "").trim();
  return text.length > MAX_DESCRIPTION_LENGTH
    ? `${text.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`
    : text;
}

export async function generateMetadata({
  params,
}: PageProps<"/roadmaps/[slug]">): Promise<Metadata> {
  const roadmap = await loadRoadmap((await params).slug);
  return { title: roadmap.title, description: plainSummary(roadmap.summary) };
}

export default async function RoadmapPage({ params }: PageProps<"/roadmaps/[slug]">) {
  const { slug } = await params;
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const [roadmap, viewer] = await Promise.all([
    loadRoadmap(slug),
    // undefined: the session lookup failed, so who this is is unknown.
    queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => undefined),
  ]);
  // The roadmap was fetched with the cookie, so it may carry a signed-in viewer's progress.
  // With the viewer unknown there is no right key for it: the client fetches its own copy.
  if (viewer !== undefined) {
    queryClient.setQueryData(roadmapQuery(slug, viewer?.id ?? null).queryKey, roadmap);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <RoadmapDetail slug={slug} serverViewerId={viewer?.id ?? null} />
    </HydrationBoundary>
  );
}
