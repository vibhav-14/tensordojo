import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { displayName, isolate } from "@/components/profile/format";
import { heatmapToday } from "@/components/profile/heatmap";
import { ProfileView } from "@/components/profile/profile-view";
import { fetchProfile } from "@/components/profile/queries";
import { ApiError } from "@/lib/api";

/**
 * One fetch per request, shared by generateMetadata and the page. A profile is public, so no
 * cookie is forwarded. An unknown username renders this segment's not-found page; any other
 * failure reaches the root error boundary.
 */
const loadProfile = cache(async (username: string) => {
  try {
    return await fetchProfile(username);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: PageProps<"/profiles/[username]">): Promise<Metadata> {
  const profile = await loadProfile((await params).username);
  // Plain text has no <bdi>, so the name is isolated with Unicode marks instead.
  const name = isolate(displayName(profile.name, profile.username));
  return {
    title: `${name} (@${profile.username})`,
    description: `${name} has solved ${profile.stats.solved.total} problems on TensorDojo.`,
  };
}

export default async function ProfilePage({ params }: PageProps<"/profiles/[username]">) {
  const profile = await loadProfile((await params).username);
  // Fixed on the server so the client renders the same grid, and never before the API's day.
  const today = heatmapToday(profile.activity, new Date());
  return <ProfileView profile={profile} today={today} />;
}
