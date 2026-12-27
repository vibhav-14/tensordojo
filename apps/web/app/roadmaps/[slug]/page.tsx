import type { Metadata } from "next";
import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { roadmapQuery, roadmapsQuery } from "@/components/roadmaps/queries";
import { RoadmapDetail } from "@/components/roadmaps/roadmap-detail";
import { Prebuilt } from "@/lib/prebuilt";

const MAX_DESCRIPTION_LENGTH = 160;

export const dynamicParams = false;

export async function generateStaticParams() {
  const all = await new QueryClient().fetchQuery(roadmapsQuery(null));
  return all.map(({ slug }) => ({ slug }));
}

/** Fetched once for both the metadata and the page. */
const loadRoadmap = cache((slug: string) => new QueryClient().fetchQuery(roadmapQuery(slug, null)));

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
  const roadmap = await loadRoadmap(slug);
  return (
    <Prebuilt load={(client) => client.setQueryData(roadmapQuery(slug, null).queryKey, roadmap)}>
      <RoadmapDetail slug={slug} />
    </Prebuilt>
  );
}
