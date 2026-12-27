"use client";

import { SignedInOnly } from "@/components/auth/signed-in-only";
import { ProblemTableSkeleton } from "@/components/problems/catalogue-skeleton";
import { StarredList } from "./starred-list";

export function Starred() {
  return (
    <SignedInOnly path="/starred" loading={<ProblemTableSkeleton />}>
      {(user) => <StarredList viewerId={user.id} />}
    </SignedInOnly>
  );
}
