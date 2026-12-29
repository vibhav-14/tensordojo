import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { topicMapQuery } from "@/components/topic-map/queries";
import { TopicMap } from "@/components/topic-map/topic-map";
import { Prebuilt } from "@/lib/prebuilt";

export const metadata: Metadata = {
  title: "Topic map",
  description: "How the TensorDojo lessons build on each other, across every course.",
};

export default function TopicMapPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <PageHeader title="Topic map">
        Every lesson and what it builds on. Arrows run from a prerequisite to the lesson that needs
        it; pick a lesson to light up the path into it and everything it unlocks.
      </PageHeader>
      <Prebuilt load={(client) => client.fetchQuery(topicMapQuery(null))}>
        <TopicMap />
      </Prebuilt>
    </div>
  );
}
