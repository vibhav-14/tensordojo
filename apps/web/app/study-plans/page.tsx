import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PlanList } from "@/components/study-plans/plan-list";
import { studyPlansQuery } from "@/components/study-plans/queries";
import { Prebuilt } from "@/lib/prebuilt";

export const metadata: Metadata = {
  title: "Study plans",
  description: "Guided paths through the TensorDojo problems, from NumPy basics to network parts.",
};

export default function StudyPlansPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader title="Study plans">
        A plan is a short, ordered route through the problem set. Each one builds a skill step by
        step, so you always know which problem to open next.
      </PageHeader>
      <Prebuilt load={(client) => client.fetchQuery(studyPlansQuery(null))}>
        <PlanList />
      </Prebuilt>
    </div>
  );
}
