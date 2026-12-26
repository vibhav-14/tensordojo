import { headers } from "next/headers";
import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { prefetchViewerId } from "@/components/learn/queries";
import { City } from "./city";
import { cityQuery } from "./towers";

/**
 * The city with the visitor's cookie forwarded, so their lit blocks are right on first paint.
 * Render it inside <Suspense>: the headline does not wait for the API.
 */
export async function CitySection() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const queryClient = new QueryClient();
  const viewerId = await prefetchViewerId(queryClient, cookie);
  if (viewerId !== undefined) await queryClient.prefetchQuery(cityQuery(viewerId, cookie));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <City serverViewerId={viewerId ?? null} />
    </HydrationBoundary>
  );
}
