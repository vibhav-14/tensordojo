"use client";

import { useQuery } from "@tanstack/react-query";
import type { StudySection } from "@tensordojo/shared";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewerId } from "@/lib/use-viewer-id";
import { CourseCards } from "./course-card";
import { coursesQuery, sameViewerPlaceholder } from "./queries";

export const SECTIONS: { section: StudySection; title: string; blurb: string }[] = [
  {
    section: "learn",
    title: "Learn",
    blurb:
      "The ideas behind the practice problems, from the notation up. Each lesson links to the problems that put it into code.",
  },
  {
    section: "build",
    title: "Build in production",
    blurb:
      "What changes when a model has to serve real users: latency, cost, drift, failure and the systems around the model.",
  },
];

function IndexSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading courses</span>
      <Skeleton className="h-112 rounded-xl" />
      <Skeleton className="h-112 rounded-xl" />
    </div>
  );
}

/** The study home: the courses of each section, with the viewer's progress. */
export function CourseIndex({ serverViewerId }: { serverViewerId: string | null }) {
  const viewerId = useViewerId(serverViewerId);
  const signedIn = viewerId !== null;
  const placeholderData = sameViewerPlaceholder(viewerId);
  const query = useQuery({ ...coursesQuery(viewerId), placeholderData });
  const courses = query.data;

  if (!courses) {
    if (!query.isError) return <IndexSkeleton />;
    return (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The courses did not load"
          description={query.error.message}
          action={
            <Button loading={query.isFetching} onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-14">
      {SECTIONS.map(({ section, title, blurb }) => {
        const inSection = courses.filter((c) => c.section === section);
        const headingId = `section-${section}`;
        return (
          <section key={section} aria-labelledby={headingId} className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <h2 id={headingId} className="text-3xl font-extrabold tracking-[-0.03em]">
                {title}
              </h2>
              <p className="max-w-2xl text-pretty text-fg-muted">{blurb}</p>
            </div>
            {inSection.length === 0 ? (
              <p className="text-sm text-fg-muted">The first courses here are on their way.</p>
            ) : (
              <CourseCards courses={inSection} signedIn={signedIn} withNextStep />
            )}
          </section>
        );
      })}
    </div>
  );
}
