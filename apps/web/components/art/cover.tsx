import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import type { CourseArt } from "./course-art";
import { IsoPicture } from "./iso-picture";

/** A coloured ground, with a focus ring that shows on it. Its text is `text-ink`. */
export const onColor = (color: string) =>
  ({ background: color, "--ring": "#1a1650" }) as CSSProperties;

/** The head of a course or roadmap page: its picture on its colour, beside the title. */
export function Cover({ art, children }: { art: CourseArt; children: ReactNode }) {
  return (
    <header
      style={onColor(art.color)}
      className="grid items-center gap-x-10 gap-y-6 rounded-xl p-6 text-ink sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]"
    >
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
      <IsoPicture boxes={art.boxes} className="order-first h-40 w-full lg:order-none lg:h-64" />
    </header>
  );
}

/** A card with a picture. Its title link covers the whole card; give other links `relative`. */
export function PictureCard({
  art,
  href,
  title,
  heading: Heading,
  id,
  children,
}: {
  art: CourseArt;
  href: string;
  title: string;
  heading: "h2" | "h3";
  id: string;
  children: ReactNode;
}) {
  return (
    <article
      aria-labelledby={id}
      style={onColor(art.color)}
      className="group relative flex h-full flex-col rounded-xl p-6 text-ink"
    >
      <IsoPicture
        boxes={art.boxes}
        className="mb-5 h-44 w-full transition-transform duration-200 motion-safe:group-hover:-translate-y-1.5"
      />
      <Heading
        id={id}
        className="text-2xl leading-tight font-extrabold tracking-[-0.03em] text-balance"
      >
        <Link
          href={href}
          className="rounded-sm after:absolute after:inset-0 after:rounded-xl hover:underline"
        >
          {title}
        </Link>
      </Heading>
      {children}
    </article>
  );
}
