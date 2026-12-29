import type { Metadata } from "next";
import { ContestPage } from "@/components/contests/contest-page";
import { contestSlugs, loadContest } from "./contests";

export const dynamicParams = false;

export const generateStaticParams = async () => (await contestSlugs()).map((slug) => ({ slug }));

export async function generateMetadata({
  params,
}: PageProps<"/compete/[slug]">): Promise<Metadata> {
  const contest = await loadContest((await params).slug);
  if (!contest) return { title: "Compete" };
  return { title: contest.title, description: `${contest.title}: a timed TensorDojo contest.` };
}

export default async function ContestRoute({ params }: PageProps<"/compete/[slug]">) {
  return <ContestPage slug={(await params).slug} />;
}
