import type { Metadata } from "next";
import { simArt } from "@/components/art/course-art";
import { PictureCard } from "@/components/art/cover";
import { PageHeader } from "@/components/layout/page-header";
import { SIMS } from "@/components/sims/sims";

export const metadata: Metadata = {
  title: "Simulations",
  description:
    "Live 3-D robotics simulations: a two-link arm, a Kalman filter and a quadrotor, with controllers to tune and faults to inject.",
};

export default function SimsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader title="Simulations">
        Robotics you can take apart while it runs. Tune the controller or the filter, inject a
        fault, and watch the machine and its plots respond. Every run starts from a seed, so the
        same settings give the same run.
      </PageHeader>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {SIMS.map(({ key, title, summary }) => (
          <li key={key}>
            <PictureCard
              art={simArt[key]}
              href={`/sims/${key}`}
              title={title}
              heading="h2"
              id={`sim-${key}`}
            >
              <p className="mt-2">{summary}</p>
            </PictureCard>
          </li>
        ))}
      </ul>
    </div>
  );
}
