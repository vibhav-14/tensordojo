import type { Metadata } from "next";
import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { fetchProblems } from "@/components/problems/static-catalogue";
import { problemDetailQuery } from "@/components/workspace/queries";
import { Workspace } from "@/components/workspace/workspace";
import { Prebuilt } from "@/lib/prebuilt";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await fetchProblems()).map(({ slug }) => ({ slug }));
}

/** Fetched once for both the metadata and the page. */
const loadProblem = cache((slug: string) =>
  new QueryClient().fetchQuery(problemDetailQuery(slug, null)),
);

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
  return (
    <Prebuilt
      load={(client) => client.setQueryData(problemDetailQuery(slug, null).queryKey, problem)}
    >
      {/* Keyed so moving to another problem starts with that problem's code and cases. */}
      <Workspace key={slug} slug={slug} />
    </Prebuilt>
  );
}
