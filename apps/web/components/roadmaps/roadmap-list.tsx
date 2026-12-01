"use client";

import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { RoadmapSummaryDto } from "@tensordojo/shared";
import { AlertIcon, ChevronRightIcon } from "@/components/icons";
import { Markdown } from "@/components/markdown/markdown";
import { demoteHeadings } from "@/components/study-plans/markdown-headings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { roadmapsQuery, sectionLabel } from "./queries";
import { RoadmapProgress } from "./roadmap-progress";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function RoadmapCard({ roadmap, signedIn }: { roadmap: RoadmapSummaryDto; signedIn: boolean }) {
  const titleId = `roadmap-${roadmap.slug}`;
  return (
    <li>
      <article
        aria-labelledby={titleId}
        className="flex h-full flex-col gap-4 rounded-lg border border-border bg-surface p-6 shadow-sm transition-colors hover:border-border-strong"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight text-balance">
            <Link
              href={`/roadmaps/${roadmap.slug}`}
              className="group inline-flex items-center gap-1 rounded-sm hover:text-accent"
            >
              {roadmap.title}
              <ChevronRightIcon className="text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
            </Link>
          </h2>
          <Badge>{sectionLabel(roadmap.section)}</Badge>
        </div>
        <Markdown className="text-sm text-fg-muted [&_p]:text-fg-muted">
          {demoteHeadings(roadmap.summary)}
        </Markdown>
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
          <p className="text-sm text-fg-muted tabular-nums">
            {plural(roadmap.lessonCount, "lesson", "lessons")}
          </p>
          {signedIn ? (
            <RoadmapProgress
              completed={roadmap.completedCount}
              total={roadmap.lessonCount}
              label={`${roadmap.title} progress`}
            />
          ) : null}
        </div>
      </article>
    </li>
  );
}

function RoadmapListSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-5 md:grid-cols-2">
      <span className="sr-only">Loading roadmaps</span>
      {[0, 1].map((key) => (
        <div key={key} className="flex flex-col gap-4 rounded-lg border border-border p-6">
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="mt-4 h-4 w-24" />
        </div>
      ))}
    </div>
  );
}

/** Every roadmap as a card; signed-in viewers also see how far along each one they are. */
export function RoadmapList({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  // Keeps the last copy on screen while another viewer's loads (after sign-in, say).
  const roadmaps = useQuery({ ...roadmapsQuery(viewerId), placeholderData: keepPreviousData });

  if (roadmaps.data) {
    if (roadmaps.data.length === 0) {
      return (
        <EmptyState
          title="No roadmaps yet"
          description="Roadmaps are on their way. Meanwhile, the study plans guide you through the problems."
          action={
            <Button asChild>
              <Link href="/study-plans">See study plans</Link>
            </Button>
          }
        />
      );
    }
    return (
      <ul className="grid gap-5 md:grid-cols-2">
        {roadmaps.data.map((roadmap) => (
          <RoadmapCard key={roadmap.slug} roadmap={roadmap} signedIn={viewerId !== null} />
        ))}
      </ul>
    );
  }
  if (roadmaps.isError) {
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The roadmaps did not load"
          description={roadmaps.error.message}
          action={
            <Button loading={roadmaps.isFetching} onClick={() => void roadmaps.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  return <RoadmapListSkeleton />;
}
