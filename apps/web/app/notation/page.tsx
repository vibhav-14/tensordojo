import type { Metadata } from "next";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { NotationLibrary } from "@/components/notation/notation-library";
import { notationQuery, parseNotationFilters } from "@/components/notation/queries";
import { toSearchParams } from "@/components/problems/filters";

export const metadata: Metadata = {
  title: "Notation",
  description:
    "A searchable reference of the mathematical notation in machine learning papers: each symbol, how to read it, what it means and its LaTeX.",
};

/**
 * Renders the library for the URL's filters on the server, then hands the data to TanStack
 * Query so searching and filtering run in the browser. A failed prefetch is not fatal: the
 * client fetches again and shows its own error state with a retry.
 */
export default async function NotationPage({ searchParams }: PageProps<"/notation">) {
  const filters = parseNotationFilters(toSearchParams(await searchParams));
  const queryClient = new QueryClient();
  await Promise.all([
    queryClient.prefetchQuery(notationQuery(filters)),
    queryClient.prefetchQuery(notationQuery({})),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Notation</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          The symbols that machine learning papers use without explaining. Look one up by name, by
          how it is read aloud, or by the LaTeX you would type for it, and copy that LaTeX straight
          into your own notes.
        </p>
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <NotationLibrary />
      </HydrationBoundary>
    </div>
  );
}
