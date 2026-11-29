import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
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
  return {
    title: `${profile.name} (@${profile.username})`,
    description: `${profile.name} has solved ${profile.stats.solved.total} problems on TensorDojo.`,
  };
}

export default async function ProfilePage({ params }: PageProps<"/profiles/[username]">) {
  const profile = await loadProfile((await params).username);
  // The heatmap's UTC day comes from the server, so the client renders the same grid.
  const today = new Date().toISOString().slice(0, 10);
  return <ProfileView profile={profile} today={today} />;
}
