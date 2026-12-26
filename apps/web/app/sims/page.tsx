import type { Metadata } from "next";
import Link from "next/link";
import { SIMS } from "@/components/sims/sims";

export const metadata: Metadata = {
  title: "Simulations",
  description:
    "Live 3-D robotics simulations: a two-link arm, a Kalman filter and a quadrotor, with controllers to tune and faults to inject.",
};

export default function SimsPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Simulations</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          Robotics you can take apart while it runs. Tune the controller or the filter, inject a
          fault, and watch the machine and its plots respond. Every run starts from a seed, so the
          same settings give the same run.
        </p>
      </header>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SIMS.map(({ key, title, summary }) => (
          <li key={key}>
            <article
              aria-labelledby={`sim-${key}`}
              className="relative flex h-full flex-col gap-1.5 rounded-lg border border-border bg-surface p-5 shadow-sm transition-colors has-[a:hover]:border-border-strong"
            >
              <h2 id={`sim-${key}`} className="text-base font-semibold">
                {/* The link's overlay makes the whole card one click target. */}
                <Link
                  href={`/sims/${key}`}
                  className="rounded-sm after:absolute after:inset-0 after:rounded-lg"
                >
                  {title}
                </Link>
              </h2>
              <p className="text-sm text-fg-muted">{summary}</p>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
