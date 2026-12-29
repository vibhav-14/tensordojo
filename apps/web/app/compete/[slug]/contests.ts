import { cache } from "react";
import { QueryClient } from "@tanstack/react-query";
import { contestQuery, contestsQuery } from "@/components/contests/queries";

// Read while the site is built, for the names of the pages only: everything else about a contest
// is live, so its pages ask for it in the browser. A new contest needs a new build of the site.

/** The one page of a site without contests, because a static site needs at least one. */
export const NO_CONTEST = "_";

export async function contestSlugs(): Promise<string[]> {
  const { upcoming, running, past } = await new QueryClient().fetchQuery(contestsQuery(null));
  const slugs = [...upcoming, ...running, ...past].map(({ slug }) => slug);
  return slugs.length > 0 ? slugs : [NO_CONTEST];
}

/** Null for the page of a site without contests. Fetched once per page. */
export const loadContest = cache(async (slug: string) =>
  slug === NO_CONTEST ? null : new QueryClient().fetchQuery(contestQuery(slug, null)),
);
