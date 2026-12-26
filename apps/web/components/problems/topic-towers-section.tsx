import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { topicTowersQuery } from "@/components/city/towers";
import { TopicTowers } from "./topic-towers";

/**
 * The towers with the viewer's own solves lit on first paint. Render it inside <Suspense>: the
 * list does not wait for it. `viewerId` is undefined when the session could not be read.
 */
export async function TopicTowersSection({
  viewerId,
  cookie,
}: {
  viewerId: string | null | undefined;
  cookie: string | undefined;
}) {
  const queryClient = new QueryClient();
  if (viewerId !== undefined) await queryClient.prefetchQuery(topicTowersQuery(viewerId, cookie));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <TopicTowers serverViewerId={viewerId} />
    </HydrationBoundary>
  );
}
