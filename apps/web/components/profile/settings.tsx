"use client";

import { SignedInOnly } from "@/components/auth/signed-in-only";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { UsernameForm } from "./username-form";

export function Settings() {
  return (
    <SignedInOnly
      path="/settings"
      loading={
        <div aria-busy="true" className="flex flex-col gap-8">
          <PageHeader title="Settings">Loading your account.</PageHeader>
          <Skeleton className="h-72" />
        </div>
      }
    >
      {(user) => (
        <>
          <PageHeader title="Settings">Signed in as {user.email}.</PageHeader>
          <UsernameForm key={user.id} initialUsername={user.username} name={user.name} />
        </>
      )}
    </SignedInOnly>
  );
}
