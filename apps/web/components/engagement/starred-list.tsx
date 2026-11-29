"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertIcon } from "@/components/icons";
import { ProblemTableSkeleton } from "@/components/problems/catalogue-skeleton";
import { ProblemTable } from "@/components/problems/problem-table";
import { tagsQuery } from "@/components/problems/queries";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { starListQuery } from "./queries";
import { StarIcon } from "./star-button";

/** The signed-in user's starred problems, newest first; the server hydrates the first load. */
export function StarredList({ viewerId }: { viewerId: string }) {
  const stars = useQuery(starListQuery(viewerId));
  const tags = useQuery(tagsQuery());
  const tagNames = useMemo(
    () => new Map((tags.data ?? []).map((tag) => [tag.slug, tag.name])),
    [tags.data],
  );
  const starredSlugs = useMemo(
    () => (stars.data ? new Set(stars.data.map((s) => s.slug)) : undefined),
    [stars.data],
  );

  if (stars.isError && !stars.data) {
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="Your starred problems did not load"
          description={stars.error.message}
          action={
            <Button loading={stars.isFetching} onClick={() => void stars.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  if (!stars.data) return <ProblemTableSkeleton />;
  if (stars.data.length === 0) {
    return (
      <EmptyState
        icon={<StarIcon filled={false} width={28} height={28} />}
        title="No starred problems yet"
        description="Star a problem from the list or from its page, and it will wait for you here."
        action={
          <Link href="/problems" className={buttonClasses("primary", "sm")}>
            Browse problems
          </Link>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <p aria-live="polite" className="text-sm text-fg-muted tabular-nums">
        {stars.data.length} starred {stars.data.length === 1 ? "problem" : "problems"}
      </p>
      <ProblemTable
        items={stars.data}
        tagNames={tagNames}
        viewerId={viewerId}
        starredSlugs={starredSlugs}
      />
    </div>
  );
}
