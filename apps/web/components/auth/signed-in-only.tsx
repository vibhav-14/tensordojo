"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SESSION_QUERY_KEY, useSession, type SessionUser } from "@/lib/session";

const subscribeToNothing = () => () => {};
/** False in the built page and during hydration, when everybody still looks like a visitor. */
const useHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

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
  const queryClient = useQueryClient();
  const { user, viewerId, isError } = useSession();
  const isVisitor = useHydrated() && viewerId === null;
  useEffect(() => {
    if (isVisitor) router.replace(`/auth?redirect=${encodeURIComponent(path)}`);
  }, [isVisitor, path, router]);

  if (user) return children(user);
  if (!isError) return loading;
  // Not a reason to ask for a sign-in: they may well be signed in.
  return (
    <div role="alert">
      <EmptyState
        icon={<AlertIcon width={28} height={28} />}
        title="We could not check who is signed in"
        description="The server is not answering. Your account is safe; try again shortly."
        action={
          <Button onClick={() => void queryClient.refetchQueries({ queryKey: SESSION_QUERY_KEY })}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
