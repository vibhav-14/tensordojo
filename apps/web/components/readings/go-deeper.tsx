import Link from "next/link";
import type { ReadingDto } from "@tensordojo/shared";
import { ReadingTitle } from "./reading-title";
import { groupByLevel, LEVEL_LABELS } from "./readings";

/** The lesson's further readings, grouped by level; nothing when it lists none. */
export function GoDeeper({ readings }: { readings: ReadingDto[] }) {
  if (readings.length === 0) return null;
  return (
    <section aria-labelledby="lesson-go-deeper" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="lesson-go-deeper" className="text-lg font-semibold tracking-tight">
          Go deeper
        </h2>
        <p className="text-sm text-fg-muted">
          Books, papers and notes that cover this lesson in more depth. The{" "}
          <Link
            href="/library"
            className="rounded-sm text-accent underline underline-offset-3 hover:text-accent-hover"
          >
            Library
          </Link>{" "}
          collects them for every course.
        </p>
      </div>
      {groupByLevel(readings).map(([level, group]) => (
        <section key={level} aria-labelledby={`go-deeper-${level}`} className="flex flex-col gap-2">
          <h3
            id={`go-deeper-${level}`}
            className="font-mono text-xs tracking-wider text-fg-subtle uppercase"
          >
            {LEVEL_LABELS[level]}
          </h3>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {group.map((reading) => (
              <li
                key={reading.url ?? `${reading.title} ${reading.year}`}
                className="flex flex-col gap-2 p-4"
              >
                <ReadingTitle {...reading} />
                <p className="text-sm text-pretty break-words">{reading.why}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
