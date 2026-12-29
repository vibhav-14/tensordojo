import type { Metadata } from "next";
import { ContestSolve } from "@/components/contests/contest-solve";
import { contestSlugs, loadContest, NO_CONTEST } from "../contests";

export const dynamicParams = false;

export async function generateStaticParams() {
  const contests = await Promise.all((await contestSlugs()).map(loadContest));
  const pages = contests.flatMap((contest) =>
    contest ? contest.problems.map(({ label }) => ({ slug: contest.slug, label })) : [],
  );
  return pages.length > 0 ? pages : [{ slug: NO_CONTEST, label: NO_CONTEST }];
}

/** Only the label: a problem's name is secret until its contest starts. */
export async function generateMetadata({
  params,
}: PageProps<"/compete/[slug]/[label]">): Promise<Metadata> {
  const { slug, label } = await params;
  const contest = await loadContest(slug);
  return { title: contest ? `${label} · ${contest.title}` : "Compete" };
}

export default async function ContestProblemRoute({
  params,
}: PageProps<"/compete/[slug]/[label]">) {
  const { slug, label } = await params;
  return <ContestSolve slug={slug} label={label} />;
}
