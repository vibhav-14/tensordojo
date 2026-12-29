import type { PracticeTestsDto } from "@tensordojo/shared";
import { fetchProblems } from "@/components/problems/static-catalogue";
import { problemPath } from "@/components/workspace/queries";
import { ApiError, apiFetch } from "@/lib/api";

export const dynamic = "force-static";
export const dynamicParams = false;

const EXTENSION = ".json";

export async function generateStaticParams() {
  return (await fetchProblems()).map(({ slug }) => ({ file: slug + EXTENSION }));
}

/** A problem's tests, for a visitor's browser to run; null where the judge runs them. */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const slug = (await params).file.slice(0, -EXTENSION.length);
  try {
    return Response.json(await apiFetch<PracticeTestsDto>(`${problemPath(slug)}/tests`));
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return Response.json(null);
    throw error;
  }
}
