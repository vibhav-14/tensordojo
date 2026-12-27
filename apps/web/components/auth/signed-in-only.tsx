"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSession, type SessionUser } from "@/lib/session";
import { SessionError } from "./session-error";

/**
 * A page for signed-in people: a visitor is sent to sign in and brought back to `path`. This only
 * decides what to show; the API checks who may read what.
 */
export function SignedInOnly({
  path,
  loading,
  children,
}: {
  path: string;
  /** Shown until we know who this is. */
  loading: ReactNode;
  children: (user: SessionUser) => ReactNode;
}) {
  const router = useRouter();
  const { user, viewerId, isError } = useSession();
  const isVisitor = viewerId === null;
  useEffect(() => {
    if (isVisitor) router.replace(`/auth?redirect=${encodeURIComponent(path)}`);
  }, [isVisitor, path, router]);

  if (user) return children(user);
  if (!isError) return loading;
  // Not a reason to ask for a sign-in: they may well be signed in.
  return <SessionError />;
}
