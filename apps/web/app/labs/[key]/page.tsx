import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeftIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown/markdown";
import { ApiError } from "@/lib/api";
import { fetchLab, plainText } from "../labs-api";
import { LabView } from "./lab-view";

const MAX_DESCRIPTION_LENGTH = 160;

/**
 * One fetch per request, shared by generateMetadata and the page. An unknown or retired lab
 * renders this segment's not-found page; any other failure reaches the error boundary.
 */
const loadLab = cache(async (key: string) => {
  try {
    return await fetchLab(key);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: PageProps<"/labs/[key]">): Promise<Metadata> {
  const lab = await loadLab((await params).key);
  const text = plainText(lab.summary);
  return {
    title: `${lab.title} lab`,
    description:
      text.length > MAX_DESCRIPTION_LENGTH
        ? `${text.slice(0, MAX_DESCRIPTION_LENGTH - 1).trimEnd()}…`
        : text,
  };
}

export default async function LabPage({ params }: PageProps<"/labs/[key]">) {
  const lab = await loadLab((await params).key);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
      <Link
        href="/labs"
        className="inline-flex items-center gap-1 self-start rounded-sm text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeftIcon width={16} height={16} />
        All labs
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{lab.title}</h1>
        <Markdown className="max-w-2xl text-pretty text-fg-muted">{lab.summary}</Markdown>
      </header>
      <section aria-label="Lab" className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <LabView labKey={lab.key} />
      </section>
      <section aria-labelledby="used-in" className="flex flex-col gap-2">
        <h2 id="used-in" className="text-lg font-semibold">
          Used in
        </h2>
        {lab.lessons.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {lab.lessons.map((lesson) => (
              <li key={`${lesson.courseSlug}/${lesson.slug}`}>
                <Link
                  href={`/learn/${lesson.courseSlug}/${lesson.slug}`}
                  // Lesson pages are a separate section; no need to prefetch every one listed.
                  prefetch={false}
                  className="font-medium text-accent underline-offset-2 hover:underline"
                >
                  {lesson.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">No lesson embeds this lab yet.</p>
        )}
      </section>
    </div>
  );
}
