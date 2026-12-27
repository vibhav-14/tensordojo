"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SESSION_QUERY_KEY } from "@/lib/session";

/** For a page that needs to know who this is when we cannot find out. */
export function SessionError() {
  const queryClient = useQueryClient();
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
