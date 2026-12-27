import type { ReactNode } from "react";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";

/**
 * Puts data into a page while the site is built, for the queries inside it to start with. It is
 * the same page for everybody, so `load` must fill in what a visitor would get (viewer id null). A
 * failed fetch fails the build: better no new site than one without its content.
 */
export async function Prebuilt({
  load,
  children,
}: {
  load: (queryClient: QueryClient) => unknown;
  children: ReactNode;
}) {
  const queryClient = new QueryClient();
  await load(queryClient);
  return <HydrationBoundary state={dehydrate(queryClient)}>{children}</HydrationBoundary>;
}
