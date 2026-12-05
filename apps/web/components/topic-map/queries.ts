import type { TopicMapDto } from "@tensordojo/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// The map carries the viewer's completed lessons, so the viewer id (null for a visitor) is part
// of the key. `cookie` forwards the session when a server component renders the page.
export function topicMapQuery(viewerId: string | null, cookie?: string) {
  return queryOptions({
    queryKey: ["topic-map", viewerId],
    queryFn: ({ signal }) =>
      apiFetch<TopicMapDto>("/api/topic-map", {
        signal,
        cache: "no-store",
        headers: cookie ? { cookie } : undefined,
      }),
  });
}

// Theme tokens that read well as fills in both themes, one per course in curriculum order;
// nodes also carry the course initials, so colour is never the only cue.
const COURSE_COLOURS = [
  "var(--syntax-function)",
  "var(--syntax-keyword)",
  "var(--syntax-string)",
  "var(--syntax-number)",
  "var(--syntax-constant)",
  "var(--accent)",
];

/** A colour for each course slug, in the order the courses first appear. */
export function courseColours(courseSlugs: readonly string[]): Map<string, string> {
  const colours = new Map<string, string>();
  for (const slug of courseSlugs) {
    if (!colours.has(slug))
      colours.set(slug, COURSE_COLOURS[colours.size % COURSE_COLOURS.length]!);
  }
  return colours;
}
