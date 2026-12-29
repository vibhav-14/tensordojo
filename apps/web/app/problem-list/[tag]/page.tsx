import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { QueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/page-header";
import { ChevronLeftIcon } from "@/components/icons";
import { problemListQuery, tagsQuery } from "@/components/problems/queries";
import { topicFilters } from "@/components/study-plans/queries";
import { TopicProblems } from "@/components/study-plans/topic-problems";
import { Prebuilt } from "@/lib/prebuilt";

export const dynamicParams = false;

/** Every tag of a listed problem, fetched once for both the metadata and the page. */
const loadTags = cache(() => new QueryClient().fetchQuery(tagsQuery()));

export async function generateStaticParams() {
  return (await loadTags()).map(({ slug }) => ({ tag: slug }));
}

const loadTag = async (slug: string) =>
  (await loadTags()).find((tag) => tag.slug === slug) ?? notFound();

export async function generateMetadata({
  params,
}: PageProps<"/problem-list/[tag]">): Promise<Metadata> {
  const tag = await loadTag((await params).tag);
  return {
    title: `${tag.name} problems`,
    description: `NumPy practice problems on ${tag.name.toLowerCase()}, with instant feedback.`,
  };
}

/** The catalogue's list, filtered to one tag. */
export default async function TopicPage({ params }: PageProps<"/problem-list/[tag]">) {
  const { tag: slug } = await params;
  const tag = await loadTag(slug);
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
      <PageHeader title={tag.name}>
        Every problem tagged {tag.name.toLowerCase()}, easiest first: {tag.problemCount} in all.
        Take them in any order, or follow a{" "}
        <Link
          href="/study-plans"
          className="rounded-sm text-accent underline underline-offset-3 hover:text-accent-hover"
        >
          study plan
        </Link>{" "}
        for a guided route.
      </PageHeader>
      <Prebuilt
        load={(client) =>
          Promise.all([
            client.fetchQuery(tagsQuery()),
            client.fetchQuery(problemListQuery(topicFilters(slug), null)),
          ])
        }
      >
        <TopicProblems tag={slug} />
      </Prebuilt>
    </div>
  );
}
