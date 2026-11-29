"use client";

import Link from "next/link";
import { useState, type SVGProps } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ProblemSummaryDto, StarredProblemDto, StarStateDto } from "@tensordojo/shared";
import { Button, buttonClasses, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { setStar, starListKey, starsRootKey, starStateKey } from "./queries";

export function StarIcon({ filled, ...props }: SVGProps<SVGSVGElement> & { filled: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8L12 3.5Z" />
    </svg>
  );
}

interface Toggle {
  problem: ProblemSummaryDto;
  starred: boolean;
}

/**
 * Stars or unstars a problem for `viewerId`. Both caches that show star state (the single
 * problem's and the starred list) change at once, are put back if the request fails, and are
 * refetched once it settles.
 */
export function useToggleStar(viewerId: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ problem, starred }: Toggle) => setStar(problem.slug, starred),
    onMutate: async ({ problem, starred }: Toggle) => {
      await queryClient.cancelQueries({ queryKey: starsRootKey(viewerId) });
      const stateKey = starStateKey(viewerId, problem.slug);
      const listKey = starListKey(viewerId);
      const before = {
        state: queryClient.getQueryData<StarStateDto>(stateKey),
        list: queryClient.getQueryData<StarredProblemDto[]>(listKey),
      };
      queryClient.setQueryData<StarStateDto>(stateKey, { starred });
      queryClient.setQueryData<StarredProblemDto[]>(listKey, (list) => {
        if (!list) return list;
        const rest = list.filter((item) => item.slug !== problem.slug);
        return starred ? [{ ...problem, starredAt: new Date().toISOString() }, ...rest] : rest;
      });
      return before;
    },
    onError: (_error, { problem }, before) => {
      queryClient.setQueryData(starStateKey(viewerId, problem.slug), before?.state);
      queryClient.setQueryData(starListKey(viewerId), before?.list);
      toast({
        title: "Couldn't update the star",
        description: "Check your connection and try again.",
        tone: "danger",
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: starsRootKey(viewerId) }),
  });
}

interface StarButtonProps {
  problem: ProblemSummaryDto;
  /** The current state; undefined while it is still loading. */
  starred: boolean | undefined;
  /** The signed-in user's id, null for a visitor, undefined while the session loads. */
  viewerId: string | null | undefined;
  className?: string;
}

/** Stars a problem with an optimistic toggle; a visitor is asked to sign in first. */
export function StarButton({ problem, starred, viewerId, className }: StarButtonProps) {
  const [promptOpen, setPromptOpen] = useState(false);
  const [redirect, setRedirect] = useState("");
  const pressed = starred === true;
  const label = pressed ? "Unstar problem" : "Star problem";
  const common: ButtonProps = {
    variant: "ghost",
    size: "icon",
    "aria-label": label,
    "aria-pressed": pressed,
    title: label,
    className: cn(pressed && "text-accent hover:text-accent-hover", className),
  };

  if (!viewerId) {
    return (
      <>
        <Button
          {...common}
          disabled={viewerId === undefined}
          onClick={() => {
            setRedirect(encodeURIComponent(window.location.pathname + window.location.search));
            setPromptOpen(true);
          }}
        >
          <StarIcon filled={false} />
        </Button>
        <Dialog open={promptOpen} onOpenChange={setPromptOpen}>
          <DialogContent
            title="Sign in to star problems"
            description="Stars are kept on your free account, so the problems you want to come back to are waiting on any device."
          >
            <div className="flex flex-wrap justify-end gap-2">
              <DialogClose asChild>
                <Button variant="ghost">Not now</Button>
              </DialogClose>
              <Link
                href={`/auth?mode=signup&redirect=${redirect}`}
                className={buttonClasses("secondary")}
              >
                Create an account
              </Link>
              <Link href={`/auth?redirect=${redirect}`} className={buttonClasses("primary")}>
                Sign in
              </Link>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }
  return <SignedInStar problem={problem} starred={starred} viewerId={viewerId} common={common} />;
}

function SignedInStar({
  problem,
  starred,
  viewerId,
  common,
}: {
  problem: ProblemSummaryDto;
  starred: boolean | undefined;
  viewerId: string;
  common: ButtonProps;
}) {
  const toggle = useToggleStar(viewerId);
  return (
    <Button
      {...common}
      disabled={starred === undefined}
      onClick={() => toggle.mutate({ problem, starred: !starred })}
    >
      <StarIcon filled={starred === true} />
    </Button>
  );
}
