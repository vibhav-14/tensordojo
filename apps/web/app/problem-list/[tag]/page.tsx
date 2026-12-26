import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { ChevronLeftIcon } from "@/components/icons";
import { problemListQuery, tagsQuery } from "@/components/problems/queries";
import { sessionPrefetchQuery } from "@/components/problems/session-prefetch";
import { topicFilters } from "@/components/study-plans/queries";
import { TopicProblems } from "@/components/study-plans/topic-problems";

/**
 * Every tag in use, once per request, shared by generateMetadata and the page. The API lists
 * only tags that have a non-archived problem, so a slug missing here is a 404.
 */
const loadTags = cache(() => new QueryClient().fetchQuery(tagsQuery()));

async function loadTag(slug: string) {
  const tag = (await loadTags()).find((t) => t.slug === slug);
  if (!tag) notFound();
  return tag;
}

export async function generateMetadata({
  params,
}: PageProps<"/problem-list/[tag]">): Promise<Metadata> {
  const tag = await loadTag((await params).tag);
  return {
    title: `${tag.name} problems`,
    description: `NumPy practice problems on ${tag.name.toLowerCase()}, with instant feedback.`,
  };
}

/**
 * The catalogue's list pre-filtered to one tag, rendered on the server with the visitor's
 * cookie forwarded so solved marks are right on first paint, then hydrated.
 */
export default async function TopicPage({ params }: PageProps<"/problem-list/[tag]">) {
  const { tag: slug } = await params;
  const [tag, tags] = await Promise.all([loadTag(slug), loadTags()]);
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  queryClient.setQueryData(tagsQuery().queryKey, tags);
  const viewer = await queryClient.fetchQuery(sessionPrefetchQuery(cookie)).catch(() => undefined);
  // undefined: the session lookup failed, so who this is is unknown.
  const viewerId = viewer === undefined ? undefined : (viewer?.id ?? null);
  await queryClient.prefetchQuery(problemListQuery(topicFilters(slug), viewerId, cookie));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb">
        <Link
          href="/problem-list"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronLeftIcon />
          All topics
        </Link>
      </nav>
      <header className="flex flex-col gap-2">
        <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">
          Topic · {tag.problemCount} {tag.problemCount === 1 ? "problem" : "problems"}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{tag.name}</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          Every problem tagged {tag.name.toLowerCase()}, easiest first. Take them in any order, or
          follow a{" "}
          <Link
            href="/study-plans"
            className="rounded-sm text-accent underline underline-offset-3 hover:text-accent-hover"
          >
            study plan
          </Link>{" "}
          for a guided route.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <TopicProblems tag={slug} serverViewerId={viewerId} />
      </HydrationBoundary>
    </div>
  );
}
