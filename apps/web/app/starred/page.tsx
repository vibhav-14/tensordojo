import type { Metadata } from "next";
import { Starred } from "@/components/engagement/starred";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Starred problems",
  description: "The problems you starred to come back to.",
};

export default function StarredPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader title="Starred problems">
        The problems you marked to come back to, most recent first. Unstar one once it has done its
        job.
      </PageHeader>
      <Starred />
    </div>
  );
}
