"use client";

import Link from "next/link";
import { useCallback, useState, type SVGProps } from "react";
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { ProblemSummaryDto, StarredProblemDto, StarStateDto } from "@tensordojo/shared";
import { Button, buttonClasses, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { isAuthRequired, setStar, starListKey, starsRootKey, starStateKey } from "./queries";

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

/** Puts a cache entry back as it was before an optimistic update, removing one it created. */
function restore(queryClient: QueryClient, queryKey: readonly unknown[], before: unknown) {
  if (before === undefined) queryClient.removeQueries({ queryKey, exact: true });
  else queryClient.setQueryData(queryKey, before);
}

/**
 * Stars or unstars `problem` for `viewerId`. Both caches that show star state (the problem's
 * own and the starred list) change at once and are put back if the request fails. Toggles of
 * one problem run one after another (a double click sends PUT, then DELETE, never both at
 * once), and the caches are refetched only after the last of them settles. A 401 calls
 * `onAuthRequired` instead of showing an error.
 */
export function useToggleStar(
  viewerId: string,
  problem: ProblemSummaryDto,
  onAuthRequired: () => void,
) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const mutationKey = ["star", viewerId, problem.slug];
  return useMutation({
    mutationKey,
    scope: { id: `star:${viewerId}:${problem.slug}` },
    mutationFn: (starred: boolean) => setStar(problem.slug, starred),
    onMutate: async (starred: boolean) => {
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
    onError: (error, _starred, before) => {
      restore(queryClient, starStateKey(viewerId, problem.slug), before?.state);
      restore(queryClient, starListKey(viewerId), before?.list);
      if (isAuthRequired(error)) {
        onAuthRequired();
        return;
      }
      toast({
        title: "Couldn't update the star",
        description: "Check your connection and try again.",
        tone: "danger",
      });
    },
    onSettled: () => {
      // This mutation still counts as running here; refetch only once no toggle is queued.
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      return queryClient.invalidateQueries({ queryKey: starsRootKey(viewerId) });
    },
  });
}

interface StarButtonProps {
  problem: ProblemSummaryDto;
  /** The current state; undefined while it is still loading. */
  starred: boolean | undefined;
  /**
   * The signed-in user's id (or UNKNOWN_VIEWER when the session lookup failed), null for a
   * visitor, undefined while the session loads.
   */
  viewerId: string | null | undefined;
  /** Called with the new state when the user toggles the star. */
  onToggle?: (starred: boolean) => void;
  className?: string;
}

/**
 * A toggle button named "Star <title>" (unique per row in a list), its state in aria-pressed.
 * Optimistic for a signed-in user; a visitor, or anyone the API answers 401, is asked to sign
 * in.
 */
export function StarButton({ problem, starred, viewerId, onToggle, className }: StarButtonProps) {
  const [promptOpen, setPromptOpen] = useState(false);
  const [redirect, setRedirect] = useState("");
  const askToSignIn = useCallback(() => {
    setRedirect(encodeURIComponent(window.location.pathname + window.location.search));
    setPromptOpen(true);
  }, []);
  const toggle = useToggleStar(viewerId ?? "", problem, askToSignIn);
  // While a toggle is queued or in flight, show where it is heading: the caches update only
  // after an await, and a quick second click must toggle from the state the user sees.
  const shown = toggle.isPending ? toggle.variables : starred;
  const pressed = shown === true;
  const common: ButtonProps = {
    variant: "ghost",
    size: "icon",
    "aria-label": `Star ${problem.title}`,
    "aria-pressed": pressed,
    title: pressed ? "Starred" : "Star",
    className: cn(pressed && "text-accent hover:text-accent-hover", className),
  };

  return (
    <>
      {/* One element whatever the session state, so focus survives a state change. */}
      <Button
        {...common}
        disabled={viewerId === undefined || (viewerId !== null && shown === undefined)}
        onClick={() => {
          if (!viewerId) return askToSignIn();
          onToggle?.(!pressed);
          toggle.mutate(!pressed);
        }}
      >
        <StarIcon filled={pressed} />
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
