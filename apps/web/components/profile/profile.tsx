"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ApiError } from "@/lib/api";
import { displayName, isolate } from "./format";
import { heatmapToday } from "./heatmap";
import { ProfileNotFound } from "./profile-not-found";
import { ProfileSkeleton } from "./profile-skeleton";
import { ProfileView } from "./profile-view";
import { profileQuery } from "./queries";

const subscribeToNothing = () => () => {};
const pathUsername = () => {
  const last = window.location.pathname.split("/").filter(Boolean).at(-1) ?? "";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
};

/**
 * The profile the address names. The built site has one page for all of them (app/profiles), so
 * whose it is only shows in the browser.
 */
export function Profile() {
  const username = useSyncExternalStore(subscribeToNothing, pathUsername, () => null);
  const query = useQuery({ ...profileQuery(username ?? ""), enabled: username !== null });
  const profile = query.data;
  const [now] = useState(() => new Date());

  // Plain text has no <bdi>, so the name is isolated with Unicode marks instead.
  const title = profile
    ? `${isolate(displayName(profile.name, profile.username))} (@${profile.username})`
    : null;
  useEffect(() => {
    if (title) document.title = `${title} · TensorDojo`;
  }, [title]);

  if (profile) return <ProfileView profile={profile} today={heatmapToday(profile.activity, now)} />;
  if (!query.isError) return <ProfileSkeleton />;
  if (query.error instanceof ApiError && query.error.status === 404) return <ProfileNotFound />;
  return (
    <div role="alert" className="flex flex-1 flex-col justify-center">
      <EmptyState
        icon={<AlertIcon width={28} height={28} />}
        title="This profile did not load"
        description={query.error.message}
        action={
          <Button loading={query.isFetching} onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
