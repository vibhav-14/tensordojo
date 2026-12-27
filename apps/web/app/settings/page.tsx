import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { UsernameForm } from "@/components/profile/username-form";
import { fetchSessionUser } from "@/lib/session-shared";

export const metadata: Metadata = { title: "Settings" };

/** Signed-in only: visitors are sent to sign in and brought back here. */
export default async function SettingsPage() {
  const cookie = (await headers()).get("cookie") ?? undefined;
  const user = await fetchSessionUser({ cookie });
  if (!user) redirect(`/auth?redirect=${encodeURIComponent("/settings")}`);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader title="Settings">Signed in as {user.email}.</PageHeader>
      <UsernameForm initialUsername={user.username} name={user.name} />
    </div>
  );
}
