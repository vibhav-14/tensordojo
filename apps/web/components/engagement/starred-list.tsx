"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertIcon } from "@/components/icons";
import { ProblemTableSkeleton } from "@/components/problems/catalogue-skeleton";
import { ProblemTable } from "@/components/problems/problem-table";
import { tagsQuery } from "@/components/problems/queries";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { STARRED_LIST_LIMIT, starListQuery } from "./queries";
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
  const container = useRef<HTMLDivElement>(null);
  // Unstarring removes the row, focused button and all; focus then moves to the star that
  // takes its place (or the one above), or to the way back to the catalogue.
  const refocusIndex = useRef<number | null>(null);
  const onStarToggle = (slug: string, nowStarred: boolean) => {
    if (nowStarred || !stars.data) return;
    refocusIndex.current = stars.data.findIndex((s) => s.slug === slug);
  };
  useEffect(() => {
    const index = refocusIndex.current;
    const root = container.current;
    if (index === null || !root) return;
    refocusIndex.current = null;
    const buttons = root.querySelectorAll<HTMLButtonElement>("tbody button[aria-pressed]");
    const next = buttons[Math.min(index, buttons.length - 1)];
    (next ?? root.querySelector<HTMLElement>('a[href="/problems"]'))?.focus();
  }, [stars.data]);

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
  const items = stars.data;
  return (
    <div ref={container}>
      {items.length === 0 ? (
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
      ) : (
        <div className="flex flex-col gap-4">
          <p aria-live="polite" className="text-sm text-fg-muted tabular-nums">
            {items.length} starred {items.length === 1 ? "problem" : "problems"}
            {items.length >= STARRED_LIST_LIMIT
              ? `. Showing your ${STARRED_LIST_LIMIT} most recent stars.`
              : null}
          </p>
          <ProblemTable
            items={items}
            tagNames={tagNames}
            viewerId={viewerId}
            starredSlugs={starredSlugs}
            onStarToggle={onStarToggle}
          />
        </div>
      )}
    </div>
  );
}
