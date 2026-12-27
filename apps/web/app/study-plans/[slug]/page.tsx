import type { Metadata } from "next";
import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { PlanDetail } from "@/components/study-plans/plan-detail";
import { studyPlanQuery, studyPlansQuery } from "@/components/study-plans/queries";
import { Prebuilt } from "@/lib/prebuilt";

const MAX_DESCRIPTION_LENGTH = 160;

export const dynamicParams = false;

export async function generateStaticParams() {
  const all = await new QueryClient().fetchQuery(studyPlansQuery(null));
  return all.map(({ slug }) => ({ slug }));
}

/** Fetched once for both the metadata and the page. */
const loadPlan = cache((slug: string) => new QueryClient().fetchQuery(studyPlanQuery(slug, null)));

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
  const plan = await loadPlan(slug);
  return (
    <Prebuilt load={(client) => client.setQueryData(studyPlanQuery(slug, null).queryKey, plan)}>
      <PlanDetail slug={slug} />
    </Prebuilt>
  );
}
