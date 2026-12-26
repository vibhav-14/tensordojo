"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertIcon } from "@/components/icons";
import { ProblemTableSkeleton } from "@/components/problems/catalogue-skeleton";
import { ProblemTable } from "@/components/problems/problem-table";
import { problemListQuery, tagsQuery } from "@/components/problems/queries";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { topicFilters } from "./queries";
import { useViewerId } from "@/lib/use-viewer-id";

/**
 * The catalogue's first page for one tag, in the catalogue's own table. A topic larger than
 * one page links on to the full, paginated catalogue view.
 */
export function TopicProblems({
  tag,
  serverViewerId,
}: {
  tag: string;
  serverViewerId: string | null | undefined;
}) {
  const viewerId = useViewerId(serverViewerId);
  const list = useQuery(problemListQuery(topicFilters(tag), viewerId));
  const tags = useQuery(tagsQuery());
  const tagNames = useMemo(
    () => new Map((tags.data ?? []).map((t) => [t.slug, t.name])),
    [tags.data],
  );

  if (list.data) {
    const { items, total } = list.data;
    return (
      <div className="flex flex-col gap-4">
        <ProblemTable
          items={items}
          tagNames={tagNames}
          viewerId={viewerId}
          starredSlugs={undefined}
        />
        {total > items.length ? (
          <Link
            href={`/problems?tag=${encodeURIComponent(tag)}`}
            className="self-start rounded-sm text-sm font-medium text-accent hover:text-accent-hover"
          >
            See all {total} in the catalogue
          </Link>
        ) : null}
      </div>
    );
  }
  if (list.isError) {
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="These problems did not load"
          description={list.error.message}
          action={
            <Button loading={list.isFetching} onClick={() => void list.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  return <ProblemTableSkeleton />;
}
