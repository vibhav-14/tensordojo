import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { QueryClient } from "@tanstack/react-query";
import { ChevronRightIcon } from "@/components/icons";
import { tagsQuery } from "@/components/problems/queries";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Topics",
  description: "Browse TensorDojo problems by topic, from activation functions to optimisation.",
};

// Tags are the same for every visitor, so this page needs no session and no client cache.
export default async function TopicsPage() {
  // Tags live in the database and change on a content seed, so render per request rather
  // than at build time (when no API may be running).
  await connection();
  const tags = await new QueryClient().fetchQuery(tagsQuery());

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Topics</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          Every problem is tagged with the ideas it practises. Pick a topic to see all of its
          problems in one list.
        </p>
      </header>
      {tags.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tags.map((tag) => (
            <li key={tag.slug}>
              <Link
                href={`/problem-list/${tag.slug}`}
                className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-sm transition-colors hover:border-border-strong"
              >
                <span className="font-medium text-fg group-hover:text-accent">{tag.name}</span>
                <span className="flex items-center gap-1 text-sm text-fg-muted tabular-nums">
                  {tag.problemCount} {tag.problemCount === 1 ? "problem" : "problems"}
                  <ChevronRightIcon className="text-fg-subtle" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No topics yet" description="Topics appear once problems are added." />
      )}
    </div>
  );
}
