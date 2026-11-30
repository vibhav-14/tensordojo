import Link from "next/link";
import { headers } from "next/headers";
import type { ProblemOfTheDayDto } from "@tensordojo/shared";
import { CheckIcon, ChevronRightIcon } from "@/components/icons";
import { DifficultyBadge } from "@/components/ui/badge";
import { fetchProblemOfTheDay } from "./queries";

/** Today's problem as a single link to its workspace, with the viewer's solved tick. */
export function PotdCard({ potd }: { potd: ProblemOfTheDayDto }) {
  const { problem } = potd;
  return (
    <Link
      href={`/problems/${problem.slug}`}
      className="group flex w-full max-w-md items-center gap-4 rounded-lg border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-border-strong"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-mono text-xs tracking-widest text-fg-muted uppercase">
          Today&apos;s problem{" "}
          <time dateTime={potd.date} className="sr-only">
            {potd.date}
          </time>
        </span>
        <span className="line-clamp-2 font-medium text-pretty text-fg group-hover:text-accent">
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

/**
 * Today's problem for this visitor, fetched with their cookie so the solved tick is theirs.
 * Render it inside <Suspense>: the rest of the page streams without waiting for the API, and
 * when the API is down or slow the card is simply left out.
 */
export async function TodaysProblem() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const potd = await fetchProblemOfTheDay(cookie);
  return potd ? <PotdCard potd={potd} /> : null;
}
