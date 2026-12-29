"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { keepPreviousData, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ContestDetailDto, ProgrammingLanguage } from "@tensordojo/shared";
import { SessionError } from "@/components/auth/session-error";
import { AlertIcon, ChevronLeftIcon } from "@/components/icons";
import { createClipMemory } from "@/components/editor/clip-memory";
import { FULLSCREEN_EDITOR_EXIT_HINT } from "@/components/editor/code-editor";
import type { BlockedDetail, BlockedInput } from "@/components/editor/locked";
import { isProblemText } from "@/components/workspace/problem-text";
import { problemDetailQuery } from "@/components/workspace/queries";
import { contestCodeStorageKey } from "@/components/workspace/use-saved-code";
import { Workspace } from "@/components/workspace/workspace";
import { WorkspaceSkeleton } from "@/components/workspace/workspace-skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useSession } from "@/lib/session";
import { ContestTimer } from "./contest-timer";
import { contestPhase } from "./format";
import { FullscreenBanner, IntegrityNotice, useContestIntegrity } from "./integrity";
import { CONTESTS_PREFIX, contestQuery, submitContestCode } from "./queries";
import { useServerNow } from "./use-server-now";

/** Why Submit is off for this viewer at this moment, or null when it is on. */
export function submitBlockedReason(
  phase: ReturnType<typeof contestPhase>,
  registered: boolean,
): string | null {
  if (phase === "upcoming") return "The contest has not started yet.";
  if (phase === "ended") return "The contest has ended; submissions are closed.";
  return registered ? null : "Register for the contest to submit.";
}

function ContestBar({
  contest,
  label,
  now,
  blockedReason,
}: {
  contest: ContestDetailDto;
  label: string;
  now: number;
  blockedReason: string | null;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-surface px-3 py-2 text-sm">
      <Link
        href={`/compete/${contest.slug}`}
        className="inline-flex min-w-0 items-center gap-1 rounded-sm font-medium hover:text-accent"
      >
        <ChevronLeftIcon width={14} height={14} />
        <span className="truncate">{contest.title}</span>
        <span className="font-mono text-fg-muted">· {label}</span>
      </Link>
      <ContestTimer now={now} startsAt={contest.startsAt} endsAt={contest.endsAt} />
      {blockedReason ? (
        <p className="text-fg-muted sm:ml-auto">
          {blockedReason}{" "}
          {blockedReason.startsWith("Register") ? (
            <Link href={`/compete/${contest.slug}`} className="text-accent underline">
              Go to the contest page
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

const SOLVE_PATH = /^\/compete\/[^/]+\/[^/]+\/?$/;

/**
 * Whether this document was loaded on a contest problem's URL, and so carries the
 * Content-Security-Policy sent for those URLs (lib/hosting.ts). A header applies to the
 * document it arrived with, so a client-side navigation from elsewhere would keep the old
 * document's (lack of) policy. Without the navigation entry we cannot tell, and assume yes
 * rather than reload forever.
 */
function documentHasSolveCsp(): boolean {
  const [entry] = performance.getEntriesByType("navigation");
  return entry === undefined || SOLVE_PATH.test(new URL(entry.name).pathname);
}

const subscribeToNothing = () => () => {};

/**
 * A contest problem in the normal workspace: Submit goes to the contest's endpoint and is off
 * outside the window (the API refuses it then too). Before the start there is no problem yet,
 * so the page shows the countdown and reloads itself when the contest opens.
 *
 * While the contest runs the editor is locked (paste from itself only, no drops, plain
 * autocomplete). A rated contest also shows its integrity notice to a registered entrant
 * before the editor opens, and logs focus and fullscreen changes after they start.
 */
export function ContestSolve({ slug, label }: { slug: string; label: string }) {
  const queryClient = useQueryClient();
  const session = useSession();
  // An entrant must not be taken for a visitor, whose contest is not logged.
  const viewerUnknown = session.viewerId === undefined;
  const viewerId = session.viewerId ?? null;
  const integrity = useContestIntegrity();
  // Starting from the notice removes the pressed button, so focus goes to the editor. Arriving
  // on a later problem of a started session leaves focus alone.
  const started = viewerId !== null && integrity.startedBy === viewerId;
  const [startedBefore] = useState(started);
  // Whose draft and copies these are. A session that expires mid-contest must not swap the code
  // on screen for the starter code, so only another account changes it.
  const [owner, setOwner] = useState(viewerId);
  if (viewerId !== null && viewerId !== owner) setOwner(viewerId);
  const clips = useMemo(
    () => createClipMemory(`tensordojo:contest-clip:${slug}:${owner ?? "visitor"}`),
    [slug, owner],
  );
  const focusEditor = useRef<(() => void) | null>(null);
  // The server cannot know, so it renders the page; the client checks once it is in charge.
  const needsCspReload = useSyncExternalStore(
    subscribeToNothing,
    () => !documentHasSolveCsp(),
    () => false,
  );
  useEffect(() => {
    if (needsCspReload) window.location.reload();
  }, [needsCspReload]);
  const contestState = useQuery({
    ...contestQuery(slug, viewerId),
    enabled: !viewerUnknown,
    placeholderData: keepPreviousData,
  });
  const contest = contestState.data;
  const now = useServerNow(contest?.serverTime ?? new Date(0).toISOString());
  const phase = contest ? contestPhase(now, contest.startsAt, contest.endsAt) : "upcoming";
  const problemSlug = contest?.problems.find((p) => p.label === label)?.slug ?? null;

  // Crossing the start or the end: refetch, which also opens the problem.
  const shownPhase = useRef(phase);
  useEffect(() => {
    if (!contest || phase === shownPhase.current) return;
    shownPhase.current = phase;
    void queryClient.invalidateQueries({ queryKey: CONTESTS_PREFIX });
  }, [contest, phase, queryClient]);

  const submit = useCallback(
    async (code: string, language?: ProgrammingLanguage) => {
      const result = await submitContestCode(slug, label, code, language);
      void queryClient.invalidateQueries({ queryKey: CONTESTS_PREFIX });
      return result;
    },
    [label, queryClient, slug],
  );

  const { record } = integrity;
  const onBlockedInput = useCallback(
    (kind: BlockedInput, detail: BlockedDetail) =>
      record(kind === "paste" ? "paste_blocked" : "drop_blocked", detail),
    [record],
  );

  // The log says whether a refused text came from any of the contest's problems, so they are all
  // kept at hand: a statement may have been copied in another tab, or a while ago.
  const logged = contest?.rated === true && contest.registration !== null && phase === "running";
  useQueries({
    queries: (logged ? contest.problems : []).flatMap(({ slug: problem }) =>
      problem ? [{ ...problemDetailQuery(problem, viewerId), staleTime: Infinity }] : [],
    ),
  });
  const isContestText = useCallback(
    (text: string) =>
      (contest?.problems ?? []).some(({ slug: problem }) => {
        const detail = problem
          ? queryClient.getQueryData(problemDetailQuery(problem, viewerId).queryKey)
          : undefined;
        return detail !== undefined && isProblemText(detail, text);
      }),
    [contest, queryClient, viewerId],
  );

  if (viewerUnknown && session.isError) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <SessionError />
      </div>
    );
  }
  if (!contest) {
    if (!contestState.isError) return <WorkspaceSkeleton />;
    return (
      <div role="alert" className="flex flex-1 flex-col justify-center">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="This contest did not load"
          description={contestState.error.message}
          action={
            <Button loading={contestState.isFetching} onClick={() => void contestState.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }
  const blockedReason = submitBlockedReason(phase, contest.registration !== null);
  const bar = (
    <ContestBar contest={contest} label={label} now={now} blockedReason={blockedReason} />
  );
  const message = (text: string) => (
    <div className="flex flex-1 flex-col">
      {bar}
      <p className="mx-auto max-w-md p-10 text-center text-fg-muted">{text}</p>
    </div>
  );
  if (needsCspReload) return message("Opening the contest editor…");
  if (!problemSlug) {
    return message("This problem opens when the contest starts. The page will load it then.");
  }
  const running = phase === "running";
  const monitored = running && contest.rated && contest.registration !== null;
  if (monitored && viewerId !== null && !started) {
    return (
      <div className="flex flex-1 flex-col">
        {bar}
        <IntegrityNotice
          contestTitle={contest.title}
          viewerId={viewerId}
          remainingMs={Date.parse(contest.endsAt) - now}
        />
      </div>
    );
  }
  return (
    <Workspace
      key={`${problemSlug}:${owner ?? "visitor"}`}
      slug={problemSlug}
      banner={
        <>
          {bar}
          {monitored ? <FullscreenBanner onReturned={() => focusEditor.current?.()} /> : null}
        </>
      }
      submitTarget={{ submit, blockedReason }}
      draftKey={contestCodeStorageKey(slug, label, owner)}
      editor={{
        locked: running,
        clips,
        isProblemText: isContestText,
        onBlockedInput,
        exitHint: monitored ? FULLSCREEN_EDITOR_EXIT_HINT : undefined,
        autoFocus: monitored && !startedBefore,
        focusRef: focusEditor,
      }}
    />
  );
}
