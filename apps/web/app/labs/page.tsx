import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { LabPicture } from "@/components/art/lab-picture";
import { Markdown } from "@/components/markdown/markdown";
import { fetchLabs, groupByCategory, humanize } from "./labs-api";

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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-12 sm:px-6">
      <header className="flex flex-col gap-4">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Labs</h1>
        <p className="max-w-[60ch] text-lg text-pretty text-fg-muted">
          Small interactive sketches, each built around one idea. Move a slider or drag a vector and
          watch the maths respond. Lessons embed them where they help, and every one also works on
          its own page.
        </p>
      </header>
      {groups.map(([category, labs]) => (
        <section
          key={category}
          aria-labelledby={`labs-${category}`}
          className="flex flex-col gap-5"
        >
          <h2 id={`labs-${category}`} className="text-2xl font-extrabold tracking-[-0.03em]">
            {humanize(category)}
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {labs.map((lab) => (
              <li key={lab.key}>
                <article
                  aria-labelledby={`lab-${lab.key}`}
                  className="group relative flex h-full flex-col gap-4 rounded-xl bg-surface p-3 pb-5 transition-colors hover:bg-surface-2"
                >
                  <LabPicture labKey={lab.key} />
                  <div className="flex min-w-0 flex-col gap-1.5 px-2">
                    <h3 id={`lab-${lab.key}`} className="text-lg leading-tight font-bold">
                      {/* The link's overlay makes the whole card one click target. */}
                      <Link
                        href={`/labs/${lab.key}`}
                        className="rounded-sm after:absolute after:inset-0 after:rounded-xl group-hover:underline"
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
