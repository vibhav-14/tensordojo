"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { IntegrityEventMeta, IntegrityEventType } from "@tensordojo/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useSession } from "@/lib/session";
import { createIntegrityLog, FLUSH_EVERY_MS, type IntegrityLog } from "./integrity-log";
import { sendIntegrityEvents } from "./queries";

/** Fullscreen exits after which the banner turns stronger, if the page was also left. */
export const REVIEW_WARNING_EXITS = 3;

/**
 * Monitoring stops this long before the contest ends, with a last send: the API refuses
 * anything that arrives after the end.
 */
export const LAST_SEND_BEFORE_END_MS = 3_000;
/** setTimeout's limit; no page stays open that long. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;
/**
 * How long entering fullscreen waits for an answer about the keyboard. The browser may ask the
 * contestant, and monitoring starts after that, or answering would be logged as a lost focus.
 */
export const KEYBOARD_ANSWER_WAIT_MS = 10_000;

export interface ContestIntegrity {
  /** The account that has read the notice and started; only then is anything logged. */
  startedBy: string | null;
  /** The document is fullscreen right now. */
  fullscreen: boolean;
  exits: number;
  /** The tab was hidden at least once since starting. */
  leftTab: boolean;
  /**
   * Requests fullscreen and starts monitoring `viewerId` for the `remainingMs` the contest
   * still runs; false when the browser refused.
   */
  start(viewerId: string, remainingMs: number): Promise<boolean>;
  /** Starts monitoring without fullscreen, logging that it was unavailable. */
  startWithoutFullscreen(
    viewerId: string,
    remainingMs: number,
    reason: "unsupported" | "refused",
  ): void;
  /** False when the browser refused. */
  reenterFullscreen(): Promise<boolean>;
  /** Logs an event; does nothing until started. */
  record(type: IntegrityEventType, meta?: IntegrityEventMeta): void;
}

const inert: ContestIntegrity = {
  startedBy: null,
  fullscreen: false,
  exits: 0,
  leftTab: false,
  start: async () => false,
  startWithoutFullscreen: () => {},
  reenterFullscreen: async () => false,
  record: () => {},
};

const IntegrityContext = createContext<ContestIntegrity>(inert);

export const useContestIntegrity = () => useContext(IntegrityContext);

const isFullscreen = () => Boolean(document.fullscreenElement);

const subscribeToNothing = () => () => {};

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/** Whether this browser can go fullscreen at all (iPhone browsers cannot). */
export function fullscreenSupported(): boolean {
  return document.fullscreenEnabled === true && "requestFullscreen" in document.documentElement;
}

/** The Keyboard Lock API, which only Chromium browsers have (and TypeScript does not know). */
interface KeyboardLock {
  lock(keys: string[]): Promise<void>;
  unlock(): void;
}
const keyboardLock = () => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;

/** False when the browser refused. */
async function requestFullscreen(): Promise<boolean> {
  try {
    await document.documentElement.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

/** Asked once, at the start: it holds for every later return to fullscreen until `unlock`. */
async function lockEscape(): Promise<void> {
  // Where it works, a press of Escape reaches the page (the editor, a dialog) and only holding
  // it leaves fullscreen. Elsewhere Escape leaves fullscreen, as the notice says.
  const answered = keyboardLock()
    ?.lock(["Escape"])
    .catch(() => {});
  if (answered) {
    const waited = new Promise((resolve) => setTimeout(resolve, KEYBOARD_ANSWER_WAIT_MS));
    await Promise.race([answered, waited]);
  }
}

/**
 * Focus and fullscreen monitoring for one contest (layer 3 of the anti-cheat plan), shared by
 * the contest's pages so moving between problems and the scoreboard keeps one session. It logs
 * nothing until the contestant starts from the notice, which only a registered entrant of a
 * running rated contest sees, and it ends when another account signs in. Logs go to people for
 * review; nothing here decides anything.
 */
export function IntegrityProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [startedBy, setStartedBy] = useState<string | null>(null);
  const [exits, setExits] = useState(0);
  const [leftTab, setLeftTab] = useState(false);
  const fullscreen = useSyncExternalStore(subscribeFullscreen, isFullscreen, () => false);
  // On from the start until just before the contest ends.
  const [monitoring, setMonitoring] = useState(false);
  // Read by record, so an event in the same tick as starting is not lost to a stale render.
  const monitoringRef = useRef(false);
  const session = useRef<{
    remainingMs: number;
    inFullscreen: boolean;
    log: IntegrityLog;
  } | null>(null);

  // Someone else signed in, or the contestant signed out: they read the notice for themselves.
  // Whatever is still sent names the first account, so the API stores nothing for the other.
  const { user, isLoading, isError } = useSession();
  if (startedBy !== null && !isLoading && !isError && user?.id !== startedBy) {
    setStartedBy(null);
    setMonitoring(false);
  }

  const record = useCallback((type: IntegrityEventType, meta?: IntegrityEventMeta) => {
    if (monitoringRef.current) session.current?.log.record(type, meta);
  }, []);

  const begin = useCallback(
    (userId: string, remainingMs: number, inFullscreen: boolean) => {
      const log = createIntegrityLog((batch, options) =>
        sendIntegrityEvents(slug, { ...batch, userId }, options),
      );
      session.current = { remainingMs, inFullscreen, log };
      monitoringRef.current = true;
      setExits(0);
      setLeftTab(false);
      setMonitoring(true);
      setStartedBy(userId);
    },
    [slug],
  );

  const start = useCallback(
    async (viewerId: string, remainingMs: number) => {
      const asked = performance.now();
      if (!(await requestFullscreen())) return false;
      await lockEscape();
      begin(viewerId, remainingMs - (performance.now() - asked), true);
      record("fullscreen_enter");
      return true;
    },
    [begin, record],
  );

  const startWithoutFullscreen = useCallback(
    (viewerId: string, remainingMs: number, reason: "unsupported" | "refused") => {
      begin(viewerId, remainingMs, false);
      record("fullscreen_unavailable", { reason });
    },
    [begin, record],
  );

  useEffect(() => {
    if (!monitoring || !session.current) return;
    const { remainingMs, log } = session.current;
    let { inFullscreen } = session.current;
    let hiddenAt: number | null = null;
    let blurredAt: number | null = null;
    // A reload or a followed link also hides the page, which is not a tab switch.
    let unloading = false;
    let leftAt = 0;
    const awayMs = (since: number) => Math.round(performance.now() - since);

    const onFullscreenChange = () => {
      if (isFullscreen() === inFullscreen) return;
      inFullscreen = !inFullscreen;
      record(inFullscreen ? "fullscreen_enter" : "fullscreen_exit");
      if (!inFullscreen) setExits((n) => n + 1);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (unloading || hiddenAt !== null) return;
        hiddenAt = performance.now();
        record("visibility_hidden");
        setLeftTab(true);
        log.flush({ keepalive: true });
      } else if (hiddenAt !== null) {
        record("visibility_visible", { awayMs: awayMs(hiddenAt) });
        hiddenAt = null;
      }
    };
    const onBlur = () => {
      if (unloading || blurredAt !== null) return;
      blurredAt = performance.now();
      record("window_blur");
    };
    const onFocus = () => {
      if (blurredAt === null) return;
      record("window_focus", { awayMs: awayMs(blurredAt) });
      blurredAt = null;
    };
    const onPageHide = () => {
      unloading = true;
      leftAt = performance.now();
      record("page_left");
      log.flush({ keepalive: true });
    };
    const onPageShow = (event: PageTransitionEvent) => {
      unloading = false;
      if (!event.persisted) return;
      // The browser brought the page back from its back-forward cache.
      record("visibility_visible", { awayMs: awayMs(leftAt) });
      onFullscreenChange();
    };
    const stop = () => {
      log.flush();
      monitoringRef.current = false;
      setMonitoring(false);
    };

    const sendTimer = setInterval(() => log.flush(), FLUSH_EVERY_MS);
    const stopTimer = setTimeout(
      stop,
      Math.min(MAX_TIMEOUT_MS, Math.max(0, remainingMs - LAST_SEND_BEFORE_END_MS)),
    );
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    // Fullscreen may have ended between the start and this effect.
    onFullscreenChange();
    return () => {
      clearInterval(sendTimer);
      clearTimeout(stopTimer);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      keyboardLock()?.unlock();
      // This layout wraps every page of the contest, so unmounting means going elsewhere on
      // the site, a practice page for example. The tab stays visible, so nothing else shows it.
      // After `stop` this records nothing.
      record("contest_left");
      log.flush({ keepalive: true });
    };
  }, [monitoring, record]);

  const value = useMemo<ContestIntegrity>(
    () => ({
      startedBy,
      fullscreen,
      exits,
      leftTab,
      start,
      startWithoutFullscreen,
      reenterFullscreen: requestFullscreen,
      record,
    }),
    [startedBy, fullscreen, exits, leftTab, start, startWithoutFullscreen, record],
  );
  return <IntegrityContext.Provider value={value}>{children}</IntegrityContext.Provider>;
}

export const INTEGRITY_NOTICE_HEADING = "Before you start: this contest is monitored";

/**
 * What a rated contest logs and why, shown before its editor opens. The start button is the
 * user gesture that fullscreen needs; a browser without fullscreen still gets in, logged.
 */
export function IntegrityNotice({
  contestTitle,
  viewerId,
  remainingMs,
}: {
  contestTitle: string;
  /** The registered entrant reading this. */
  viewerId: string;
  /** How long the contest still runs. */
  remainingMs: number;
}) {
  const integrity = useContestIntegrity();
  // Support never changes, so there is nothing to subscribe to; the server assumes it.
  const supported = useSyncExternalStore(subscribeToNothing, fullscreenSupported, () => true);
  const [refused, setRefused] = useState(false);
  const [starting, setStarting] = useState(false);
  const canFullscreen = supported && !refused;

  return (
    <section
      aria-labelledby="integrity-notice-heading"
      className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6 sm:p-10"
    >
      <h1 id="integrity-notice-heading" className="text-xl font-semibold text-balance">
        {INTEGRITY_NOTICE_HEADING}
      </h1>
      <p>
        {contestTitle} is a rated contest, so it is monitored and your attempt may be reviewed. Here
        is what that means for you:
      </p>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        <li>
          You solve in fullscreen. In most browsers Escape leaves it. To move out of the code editor
          with the keyboard, press Control+M (Shift+Option+M on a Mac), then Tab. Your browser may
          ask to use your keyboard, so that Escape works inside the page; you can refuse.
        </li>
        <li>
          Pasting works only for code you copied from the contest editor itself, and dragging text
          or files into it is off.
        </li>
        <li>
          We record these, each with its time:
          <ul className="mt-1 flex list-[circle] flex-col gap-1 pl-5">
            <li>entering or leaving fullscreen, or why your browser could not enter it;</li>
            <li>
              this tab being hidden or this window losing focus, when you came back and how long you
              were away;
            </li>
            <li>reloading or closing the page, or leaving the contest&apos;s pages;</li>
            <li>
              pastes the editor blocks: how long the text was and whether it came from the
              contest&apos;s problems, never the text;
            </li>
            <li>
              drops the editor blocks: the number of files, or whether the text came from the
              contest&apos;s problems.
            </li>
          </ul>
        </li>
        <li>
          Each entry also has your browser&apos;s own clock time and a random number for this visit.
          After 2,000 entries we only note that later ones were not kept.
        </li>
        <li>
          A window also loses focus to the address bar, the find bar, a password manager or a system
          message. The record cannot tell these from another window.
        </li>
        <li>Your screen and camera are never recorded.</li>
        <li>
          Nothing is decided automatically, and an entry on its own is never a penalty. The record
          is kept with the contest.
        </li>
      </ul>
      {/* Present from the start, so screen readers announce what appears in it. */}
      <p role="status">
        {canFullscreen
          ? starting
            ? "Waiting for your browser. If it asks you something, either answer is fine."
            : null
          : `${
              supported
                ? "Your browser did not allow fullscreen."
                : "This browser cannot go fullscreen (iPhone browsers cannot, for example)."
            } You can still take part: we record that fullscreen was unavailable and why.`}
      </p>
      {/* One button that changes its job, so a refusal leaves focus where it is. */}
      <div>
        {canFullscreen ? (
          <Button
            size="lg"
            aria-disabled={starting}
            onClick={async () => {
              if (starting) return;
              setStarting(true);
              if (!(await integrity.start(viewerId, remainingMs))) setRefused(true);
              setStarting(false);
            }}
          >
            Enter fullscreen and start
          </Button>
        ) : (
          <Button
            size="lg"
            onClick={() =>
              integrity.startWithoutFullscreen(
                viewerId,
                remainingMs,
                supported ? "refused" : "unsupported",
              )
            }
          >
            Continue without fullscreen
          </Button>
        )}
      </div>
    </section>
  );
}

/**
 * Shown while solving after the contestant has left fullscreen. It never blocks the editor;
 * it turns stronger only when the tab was left too, since exits alone may just be Escape.
 * `onReturned` runs once fullscreen is back and the button is gone, to move focus on.
 */
export function FullscreenBanner({ onReturned }: { onReturned: () => void }) {
  const { startedBy, fullscreen, exits, leftTab, reenterFullscreen } = useContestIntegrity();
  // The exit after which the browser refused to go back, so a later exit starts afresh.
  const [refusedAtExit, setRefusedAtExit] = useState(0);
  const shown = startedBy !== null && !fullscreen && exits > 0;
  const strong = leftTab && exits >= REVIEW_WARNING_EXITS;
  const refused = refusedAtExit === exits;
  return (
    <div
      className={cn(
        shown && "flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2 text-sm",
        shown && (strong ? "border-danger bg-surface-2 font-medium" : "border-border bg-surface"),
      )}
    >
      {/* Always present, so screen readers announce what appears in it. */}
      <div role="status">
        {shown ? (
          <p key={exits}>
            {strong
              ? `You have left fullscreen ${exits} times and this tab was hidden. Your attempt may be reviewed.`
              : "You left fullscreen, and the time is recorded. You can keep solving; please go back when you can."}
            {refused ? " Your browser did not allow fullscreen just now." : null}
          </p>
        ) : null}
      </div>
      {shown ? (
        <Button
          size="sm"
          variant={strong ? "primary" : "secondary"}
          onClick={async () => {
            if (await reenterFullscreen()) onReturned();
            else setRefusedAtExit(exits);
          }}
        >
          Return to fullscreen
        </Button>
      ) : null}
    </div>
  );
}
