"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ContestStatus } from "@tensordojo/shared";
import { CheckIcon } from "@/components/icons";
import { Button, buttonClasses } from "@/components/ui/button";
import { CONTESTS_PREFIX, registerForContest } from "./queries";

/**
 * Register for a contest that has not ended. A visitor is sent to sign in first; once
 * registered the button becomes a "Registered" mark. Registering puts the viewer's name on the
 * public scoreboard once they submit, which the hint says.
 */
export function RegisterButton({
  slug,
  title,
  status,
  registered,
  signedIn,
  size = "md",
}: {
  slug: string;
  title: string;
  status: ContestStatus;
  registered: boolean;
  signedIn: boolean;
  size?: "sm" | "md";
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => registerForContest(slug),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONTESTS_PREFIX }),
  });

  if (registered || mutation.isSuccess) {
    return (
      <p className="inline-flex items-center gap-1.5 text-sm font-medium text-accepted">
        <CheckIcon width={16} height={16} strokeWidth={2.5} />
        Registered
      </p>
    );
  }
  if (status === "ended") return null;
  if (!signedIn) {
    const redirect = encodeURIComponent(`/compete/${slug}`);
    return (
      <Link href={`/auth?redirect=${redirect}`} className={buttonClasses("secondary", size)}>
        Sign in to register
      </Link>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button
        size={size}
        loading={mutation.isPending}
        onClick={() => mutation.mutate()}
        aria-label={`Register for ${title}`}
      >
        Register
      </Button>
      {mutation.isError ? (
        <p role="alert" className="text-sm text-danger">
          {mutation.error.message}
        </p>
      ) : null}
    </div>
  );
}
