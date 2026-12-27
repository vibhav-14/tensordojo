import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CourseIndex } from "@/components/learn/course-index";
import { coursesQuery } from "@/components/learn/queries";
import { Prebuilt } from "@/lib/prebuilt";

export const metadata: Metadata = {
  title: "Learn",
  description:
    "Free courses on the mathematics, models and production systems behind machine learning, each lesson linked to problems you can solve.",
};

export default function LearnPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6">
      <PageHeader title="Learn the ideas, then code them">
        Short lessons with worked maths, interactive labs and quick self-checks. Every lesson points
        at the practice problems that use it, so reading and solving stay one loop. Free, like
        everything here.
      </PageHeader>
      <Prebuilt load={(client) => client.fetchQuery(coursesQuery(null))}>
        <CourseIndex />
      </Prebuilt>
    </div>
  );
}
