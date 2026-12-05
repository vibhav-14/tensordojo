import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Markdown } from "@/components/markdown/markdown";
import { humanize } from "@/components/notation/queries";
import { fetchLabs, groupByCategory } from "./labs-api";
import { LabPreview } from "./lab-preview";

export const metadata: Metadata = {
  title: "Labs",
  description:
    "Interactive sketches of the maths behind machine learning: sets, sums, matrices, activations, softmax and gradient descent.",
};

/** Every lab, grouped by category. A failed fetch reaches the app's error boundary. */
export default async function LabsPage() {
  // Render per request: the labs come from the API, which is not running at build time.
  await connection();
  const groups = groupByCategory(await fetchLabs());
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Labs</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          Small interactive sketches, each built around one idea. Move a slider or drag a vector and
          watch the maths respond. Lessons embed them where they help, and every one also works on
          its own page.
        </p>
      </header>
      {groups.map(([category, labs]) => (
        <section
          key={category}
          aria-labelledby={`labs-${category}`}
          className="flex flex-col gap-4"
        >
          <h2 id={`labs-${category}`} className="text-xl font-semibold tracking-tight">
            {humanize(category)}
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {labs.map((lab) => (
              <li key={lab.key}>
                <article
                  aria-labelledby={`lab-${lab.key}`}
                  className="relative flex h-full gap-4 rounded-lg border border-border bg-surface p-5 shadow-sm transition-colors has-[a:hover]:border-border-strong"
                >
                  <LabPreview labKey={lab.key} />
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <h3 id={`lab-${lab.key}`} className="text-base font-semibold">
                      {/* The link covers the whole card; the summary stays selectable text. */}
                      <Link
                        href={`/labs/${lab.key}`}
                        className="rounded-sm after:absolute after:inset-0 after:rounded-lg"
                      >
                        {lab.title}
                      </Link>
                    </h3>
                    <Markdown className="text-sm text-fg-muted">{lab.summary}</Markdown>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
