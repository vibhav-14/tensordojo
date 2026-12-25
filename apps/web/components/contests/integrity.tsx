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
import { createIntegrityLog, FLUSH_EVERY_MS } from "./integrity-log";
import { sendIntegrityEvents } from "./queries";

/** Fullscreen exits after which the banner turns stronger, if the page was also left. */
export const REVIEW_WARNING_EXITS = 3;

export interface ContestIntegrity {
  /** The contestant has read the notice and started; only then is anything logged. */
  started: boolean;
  /** The document is fullscreen right now. */
  fullscreen: boolean;
  exits: number;
  /** The tab was hidden at least once since starting. */
  leftTab: boolean;
  /** Requests fullscreen and starts monitoring; false when the browser refused. */
  start(): Promise<boolean>;
  /** Starts monitoring without fullscreen, logging that it was unavailable. */
  startWithoutFullscreen(reason: "unsupported" | "refused"): void;
  reenterFullscreen(): void;
  /** Logs an event; does nothing until started. */
  record(type: IntegrityEventType, meta?: IntegrityEventMeta): void;
}

const inert: ContestIntegrity = {
  started: false,
  fullscreen: false,
  exits: 0,
  leftTab: false,
  start: async () => false,
  startWithoutFullscreen: () => {},
  reenterFullscreen: () => {},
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

async function requestFullscreen(): Promise<boolean> {
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    return false;
  }
  // Where it works, a press of Escape reaches the page (the editor, a dialog) and only holding
  // it leaves fullscreen. Elsewhere Escape leaves fullscreen, as the notice says.
  await keyboardLock()
    ?.lock(["Escape"])
    .catch(() => {});
  return true;
}

/**
 * Focus and fullscreen monitoring for one contest (layer 3 of the anti-cheat plan), shared by
 * the contest's pages so moving between problems and the scoreboard keeps one session. It logs
 * nothing until the contestant starts from the notice, which only a registered entrant of a
 * running rated contest sees. Logs go to people for review; nothing here decides anything.
 */
export function IntegrityProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [started, setStarted] = useState(false);
  const [exits, setExits] = useState(0);
  const [leftTab, setLeftTab] = useState(false);
  const fullscreen = useSyncExternalStore(subscribeFullscreen, isFullscreen, () => false);
  const [log] = useState(() =>
    createIntegrityLog((events, options) => sendIntegrityEvents(slug, events, options)),
  );
  // Read by record, so an event in the same tick as starting is not lost to a stale render.
  const startedRef = useRef(false);

  const record = useCallback(
    (type: IntegrityEventType, meta?: IntegrityEventMeta) => {
      if (startedRef.current) log.record(type, meta);
    },
    [log],
  );

  const begin = useCallback(() => {
    startedRef.current = true;
    setStarted(true);
  }, []);

  const start = useCallback(async () => {
    if (!(await requestFullscreen())) return false;
    begin();
    record("fullscreen_enter");
    return true;
  }, [begin, record]);

  const startWithoutFullscreen = useCallback(
    (reason: "unsupported" | "refused") => {
      begin();
      record("fullscreen_unavailable", { reason });
    },
    [begin, record],
  );

  useEffect(() => {
    if (!started) return;
    const onFullscreenChange = () => {
      if (isFullscreen()) {
        record("fullscreen_enter");
      } else {
        record("fullscreen_exit");
        setExits((n) => n + 1);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        record("visibility_hidden");
        setLeftTab(true);
        log.flush({ keepalive: true });
      } else {
        record("visibility_visible");
      }
    };
    const onBlur = () => record("window_blur");
    const onFocus = () => record("window_focus");
    const onPageHide = () => log.flush({ keepalive: true });
    const timer = setInterval(() => log.flush(), FLUSH_EVERY_MS);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pagehide", onPageHide);
      keyboardLock()?.unlock();
      // This layout wraps every page of the contest, so unmounting means going elsewhere on
      // the site, a practice page for example. The tab stays visible, so nothing else shows it.
      record("contest_left");
      log.flush({ keepalive: true });
    };
  }, [started, record, log]);

  const value = useMemo<ContestIntegrity>(
    () => ({
      started,
      fullscreen,
      exits,
      leftTab,
      start,
      startWithoutFullscreen,
      reenterFullscreen: () => void requestFullscreen(),
      record,
    }),
    [started, fullscreen, exits, leftTab, start, startWithoutFullscreen, record],
  );
  return <IntegrityContext.Provider value={value}>{children}</IntegrityContext.Provider>;
}

export const INTEGRITY_NOTICE_HEADING = "Before you start: this contest is monitored";

/**
 * What a rated contest logs and why, shown before its editor opens. The start button is the
 * user gesture that fullscreen needs; a browser without fullscreen still gets in, logged.
 */
export function IntegrityNotice({ contestTitle }: { contestTitle: string }) {
  const integrity = useContestIntegrity();
  // Support never changes, so there is nothing to subscribe to; the server assumes it.
  const supported = useSyncExternalStore(subscribeToNothing, fullscreenSupported, () => true);
  const [refused, setRefused] = useState(false);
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
        {contestTitle} is a rated contest, so it is monitored and reviewed. Here is what that means
        for you:
      </p>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        <li>
          You solve in fullscreen. In most browsers Escape leaves it. To move out of the code editor
          with the keyboard, press Control+M (Shift+Option+M on a Mac), then Tab.
        </li>
        <li>
          Leaving fullscreen, switching to another tab or window, and pastes the editor blocks are
          logged with the time they happened. Your screen and camera are never recorded.
        </li>
        <li>
          Pasting works only for code you copied from the contest editor itself, and dragging text
          or files into it is off.
        </li>
        <li>
          People review the logs. Nothing is decided automatically, and a log entry on its own is
          never a penalty.
        </li>
      </ul>
      {canFullscreen ? (
        <div>
          <Button
            size="lg"
            onClick={async () => {
              if (!(await integrity.start())) setRefused(true);
            }}
          >
            Enter fullscreen and start
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p role="status">
            {supported
              ? "Your browser did not allow fullscreen."
              : "This browser cannot go fullscreen (iPhone and iPad browsers cannot, for example)."}{" "}
            You can still take part: we log that fullscreen was unavailable, so reviewers know why.
          </p>
          <Button
            size="lg"
            onClick={() => integrity.startWithoutFullscreen(supported ? "refused" : "unsupported")}
          >
            Continue without fullscreen
          </Button>
        </div>
      )}
    </section>
  );
}

/**
 * Shown while solving after the contestant has left fullscreen. It never blocks the editor;
 * it turns stronger only when the tab was left too, since exits alone may just be Escape.
 */
export function FullscreenBanner() {
  const { started, fullscreen, exits, leftTab, reenterFullscreen } = useContestIntegrity();
  if (!started || fullscreen || exits === 0) return null;
  const strong = leftTab && exits >= REVIEW_WARNING_EXITS;
  return (
    <div
      role="status"
      className={cn(
        "flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2 text-sm",
        strong ? "border-danger bg-surface-2 font-medium" : "border-border bg-surface",
      )}
    >
      <p>
        {strong
          ? `You have left fullscreen ${exits} times and switched tabs. Your attempt may be reviewed.`
          : "You left fullscreen, and the time is logged. You can keep solving; please go back when you can."}
      </p>
      <Button size="sm" variant={strong ? "primary" : "secondary"} onClick={reenterFullscreen}>
        Return to fullscreen
      </Button>
    </div>
  );
}
