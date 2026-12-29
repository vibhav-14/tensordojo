"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { potdIndex, utcDate } from "@tensordojo/shared";
import { CheckIcon, ChevronRightIcon } from "@/components/icons";
import { cityQuery, type CityBlock, type Tower } from "@/components/city/towers";
import { DifficultyBadge } from "@/components/ui/badge";
import { useViewerQuery } from "@/lib/viewer-query";

/** The day's problem: the one GET /api/potd picks, as long as no problem is premium. */
export function problemOfTheDay(towers: readonly Tower[], date: string): CityBlock | null {
  // Compared as the database does (collate "C"), not by language.
  const problems = towers
    .flatMap(({ blocks }) => blocks)
    .sort((a, b) => (a.slug < b.slug ? -1 : 1));
  return problems.length === 0 ? null : problems[potdIndex(date, problems.length)]!;
}

const subscribeToNothing = () => () => {};

/** Today's problem as a single link to its workspace, with the viewer's solved tick. */
export function TodaysProblem() {
  // Not when the site was built: the page only knows the day once it is in a browser.
  const today = useSyncExternalStore(
    subscribeToNothing,
    () => utcDate(new Date()),
    () => null,
  );
  const { data: towers = [] } = useViewerQuery(cityQuery);
  const problem = today === null ? null : problemOfTheDay(towers, today);
  // As high as the card with a title on one line, so the page does not jump.
  if (!problem) return <div aria-hidden className="h-18" />;
  return (
    <Link
      href={`/problems/${problem.slug}`}
      className="group flex w-full max-w-md items-center gap-4 rounded-lg bg-bg px-4 py-3 transition-colors hover:bg-surface-2"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm text-fg-muted">
          Today&apos;s problem{" "}
          <time dateTime={today!} className="sr-only">
            {today}
          </time>
        </span>
        <span className="line-clamp-2 font-semibold text-pretty text-fg group-hover:text-accent">
          {problem.title}
        </span>
      </span>
      {problem.solved ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-accepted">
          <CheckIcon strokeWidth={2.5} />
          Solved
        </span>
      ) : null}
      <DifficultyBadge difficulty={problem.difficulty} />
      <ChevronRightIcon className="shrink-0 text-fg-subtle group-hover:text-fg" />
    </Link>
  );
}
