import type { ReadingKind } from "@tensordojo/shared";
import { Badge } from "@/components/ui/badge";
import { authorList, KIND_LABELS } from "./readings";

/**
 * A reading's kind, title (a link opening in a new tab when there is a URL) and byline. The
 * caller picks the title's heading level so the page outline stays right.
 */
export function ReadingTitle({
  kind,
  title,
  url,
  authors,
  year,
  where,
  as: Heading,
  id,
}: {
  kind: ReadingKind;
  title: string;
  url: string | null;
  authors: string[];
  year: number;
  where?: string;
  as: "h2" | "h3" | "h4";
  /** For a container's aria-labelledby. */
  id?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Heading
        id={id}
        className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-base font-semibold break-words"
      >
        <Badge className="self-center">{KIND_LABELS[kind]}</Badge>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 rounded-sm text-accent underline underline-offset-3 hover:text-accent-hover"
          >
            {title}
            <span className="sr-only">, opens in a new tab</span>
          </a>
        ) : (
          <span className="min-w-0">{title}</span>
        )}
      </Heading>
      <p className="text-sm break-words text-fg-muted">
        {authorList(authors)}, {year}
        {where ? `. ${where}` : null}
      </p>
    </div>
  );
}
