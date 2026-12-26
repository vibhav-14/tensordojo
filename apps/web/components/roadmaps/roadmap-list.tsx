"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { RoadmapSummaryDto } from "@tensordojo/shared";
import { roadmapArt } from "@/components/art/course-art";
import { PictureCard } from "@/components/art/cover";
import { AlertIcon } from "@/components/icons";
import { LessonCells, lessonsDone } from "@/components/learn/lesson-cells";
import { MarkdownText } from "@/components/learn/markdown-text";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { roadmapsQuery, sectionLabel } from "./queries";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function RoadmapCard({ roadmap, signedIn }: { roadmap: RoadmapSummaryDto; signedIn: boolean }) {
  return (
    <li>
      <PictureCard
        art={roadmapArt}
        href={`/roadmaps/${roadmap.slug}`}
        title={roadmap.title}
        heading="h2"
        id={`roadmap-${roadmap.slug}`}
      >
        <div className="mt-2 mb-5 flex flex-col gap-2 text-base leading-snug">
          <MarkdownText>{roadmap.summary}</MarkdownText>
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <LessonCells
            total={roadmap.lessonCount}
            completed={roadmap.completedCount}
            label={signedIn ? `${roadmap.title} progress` : undefined}
          />
          <p className="flex justify-between gap-4 text-sm font-semibold tabular-nums">
            <span>
              {signedIn
                ? lessonsDone(roadmap.completedCount, roadmap.lessonCount)
                : plural(roadmap.lessonCount, "lesson", "lessons")}
            </span>
            <span>{sectionLabel(roadmap.section)}</span>
          </p>
        </div>
      </PictureCard>
    </li>
  );
}

function RoadmapListSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-5 md:grid-cols-2">
      <span className="sr-only">Loading roadmaps</span>
      {[0, 1].map((key) => (
        <Skeleton key={key} className="h-112 rounded-xl" />
      ))}
    </div>
  );
}

/** Every roadmap as a card; signed-in viewers also see how far along each one they are. */
export function RoadmapList({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  // No placeholder from the previous key: that would show another viewer's progress.
  const roadmaps = useQuery(roadmapsQuery(viewerId));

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
