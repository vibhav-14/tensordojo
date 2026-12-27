"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type {
  ProgrammingLanguage,
  RunRequestDto,
  RunResultDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { ApiError } from "@/lib/api";
import { SESSION_QUERY_KEY } from "@/lib/session";
import { describeError, describeUnsaved, type ExecutionMode, type FriendlyError } from "./errors";
import { NotSavedError, type Executor } from "./executors";
import { submissionsKey } from "./queries";

const PROBLEMS_PREFIX = ["problems"] as const;
const STUDY_PLANS_PREFIX = ["study-plans"] as const;

/** The latest finished run or submit. `seq` grows with each one, so views can reset on it. */
export type Outcome =
  | { status: "idle"; seq: 0 }
  | { status: "result"; mode: "run"; result: RunResultDto; seq: number }
  | { status: "result"; mode: "submit"; result: SubmitResultDto; seq: number }
  /** Checked in the browser, but not saved; `saveAgain` retries that part only. */
  | { status: "unsaved"; mode: "submit"; result: RunResultDto; error: FriendlyError; seq: number }
  | { status: "error"; mode: ExecutionMode; error: FriendlyError; seq: number };

type FinishedOutcome = Exclude<Outcome, { status: "idle" }>;
// Omit applied to each member (a conditional on a type parameter distributes), so the union
// stays discriminated.
type WithoutSeq<T> = T extends unknown ? Omit<T, "seq"> : never;
type OutcomeInput = WithoutSeq<FinishedOutcome>;

/**
 * Runs and submits code for one problem. Pressing Run again aborts the run in flight; a
 * submit aborts any run in flight, and neither a run nor another submit can start until it
 * finishes, so its graded result is never replaced by a late run. An accepted submit marks
 * the problem solved and refreshes every cached view of it. Keep `executor` stable.
 */
export function useExecution(slug: string, executor: Executor) {
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<Outcome>({ status: "idle", seq: 0 });
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [solvedNow, setSolvedNow] = useState(false);
  const runController = useRef<AbortController | null>(null);
  const submitInFlight = useRef(false);
  const unsaved = useRef<NotSavedError | null>(null);
  const seq = useRef(0);

  const finish = useCallback((next: OutcomeInput) => {
    seq.current += 1;
    setOutcome({ ...next, seq: seq.current } as FinishedOutcome);
  }, []);

  const fail = useCallback(
    (error: unknown, mode: ExecutionMode) => {
      // A 401 means the header's idea of who is signed in is stale too.
      const cause = error instanceof NotSavedError ? error.cause : error;
      if (cause instanceof ApiError && cause.status === 401) {
        void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
      }
      if (error instanceof NotSavedError) {
        unsaved.current = error;
        const { result } = error;
        finish({ status: "unsaved", mode: "submit", result, error: describeUnsaved(error.cause) });
        return;
      }
      finish({ status: "error", mode, error: describeError(error, mode) });
    },
    [finish, queryClient],
  );

  const run = useCallback(
    async (body: RunRequestDto) => {
      if (submitInFlight.current) return;
      runController.current?.abort();
      const controller = new AbortController();
      runController.current = controller;
      setRunning(true);
      try {
        const result = await executor.run(body, controller.signal);
        if (!controller.signal.aborted) finish({ status: "result", mode: "run", result });
      } catch (error) {
        if (!controller.signal.aborted) fail(error, "run");
      } finally {
        if (runController.current === controller) {
          runController.current = null;
          setRunning(false);
        }
      }
    },
    [executor, fail, finish],
  );

  const grade = useCallback(
    async (attempt: () => Promise<SubmitResultDto>) => {
      if (submitInFlight.current) return;
      submitInFlight.current = true;
      runController.current?.abort();
      setSubmitting(true);
      try {
        const result = await attempt();
        finish({ status: "result", mode: "submit", result });
        void queryClient.invalidateQueries({ queryKey: submissionsKey(slug) });
        if (result.verdict === "accepted") {
          setSolvedNow(true);
          // The catalogue list and this problem's detail share the prefix.
          void queryClient.invalidateQueries({ queryKey: PROBLEMS_PREFIX });
          // Study plan progress counts solves too.
          void queryClient.invalidateQueries({ queryKey: STUDY_PLANS_PREFIX });
        }
      } catch (error) {
        fail(error, "submit");
      } finally {
        submitInFlight.current = false;
        setSubmitting(false);
      }
    },
    [fail, finish, queryClient, slug],
  );
  const submit = useCallback(
    (code: string, language?: ProgrammingLanguage) => grade(() => executor.submit(code, language)),
    [executor, grade],
  );
  const saveAgain = useCallback(async () => {
    if (!unsaved.current) return;
    setSaving(true);
    await grade(unsaved.current.save);
    setSaving(false);
  }, [grade]);

  useEffect(() => () => runController.current?.abort(), []);

  return { outcome, running, submitting, saving, solvedNow, run, submit, saveAgain };
}
