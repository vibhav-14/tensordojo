import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { roadmapsQuery } from "@/components/roadmaps/queries";
import { RoadmapList } from "@/components/roadmaps/roadmap-list";
import { Prebuilt } from "@/lib/prebuilt";

export const metadata: Metadata = {
  title: "Roadmaps",
  description: "Ordered paths through the TensorDojo lessons, milestone by milestone.",
};

export default function RoadmapsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader title="Roadmaps">
        A roadmap strings lessons from several courses into one route, in milestones. Follow one
        from the first step and each lesson builds on the ones before it.
      </PageHeader>
      <Prebuilt load={(client) => client.fetchQuery(roadmapsQuery(null))}>
        <RoadmapList />
      </Prebuilt>
    </div>
  );
}
