"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { CaseResultDto, RunResultDto, SubmitResultDto } from "@tensordojo/shared";
import { AlertIcon, CheckIcon, ClockIcon, CrossIcon } from "@/components/icons";
import { Badge, VerdictBadge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import type { FriendlyError } from "./errors";
import { LitBlock, type CityPlace } from "./lit-block";
import { findMismatch, formatValue, outputText, stdinOf } from "./format";
import type { Outcome } from "./use-execution";
import { VERDICTS, formatRuntime, needsDetailLabel } from "./verdicts";

export const VERDICT_BANNER_ID = "workspace-verdict";

const STATUS_ICON: Record<
  CaseResultDto["status"],
  { Icon: typeof CheckIcon; className: string; label: string }
> = {
  passed: { Icon: CheckIcon, className: "text-accepted", label: "passed" },
  failed: { Icon: CrossIcon, className: "text-wrong", label: "failed" },
  error: { Icon: AlertIcon, className: "text-error", label: "error" },
  not_run: { Icon: ClockIcon, className: "text-pending", label: "not run" },
};

function StatusIcon({ status }: { status: CaseResultDto["status"] }) {
  const { Icon, className } = STATUS_ICON[status];
  return <Icon width={14} height={14} strokeWidth={2.5} className={cn("shrink-0", className)} />;
}

const blockClasses =
  "rounded-md border border-border bg-code px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]";

// Output is untrusted and can be huge (a print in a loop, a 256 KB array). These keep the
// page responsive: long blocks are cut until asked for, big arrays are not split per value.
const MAX_BLOCK_CHARS = 10_000;
const MAX_HIGHLIGHTED_VALUES = 200;
const MAX_LISTED_INDICES = 10;

/** A labelled block of output, cut at MAX_BLOCK_CHARS behind a "Show full output" toggle. */
function OutputBlock({
  label,
  text,
  className,
}: {
  label: string;
  text: string;
  className?: string;
}) {
  const labelId = useId();
  const [expanded, setExpanded] = useState(false);
  const long = text.length > MAX_BLOCK_CHARS;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p id={labelId} className="text-xs font-medium text-fg-muted">
        {label}
      </p>
      <pre aria-labelledby={labelId} className={cn(blockClasses, className)}>
        {long && !expanded ? `${text.slice(0, MAX_BLOCK_CHARS)}…` : text}
      </pre>
      {long ? (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded
            ? "Show less"
            : `Show full output (${text.length.toLocaleString("en")} characters)`}
        </Button>
      ) : null}
    </div>
  );
}

function describeIndices(indices: number[]): string {
  if (indices.length === 1) return `Differs at index ${indices[0]}`;
  const listed = indices.slice(0, MAX_LISTED_INDICES).join(", ");
  const more = indices.length > MAX_LISTED_INDICES ? ", …" : "";
  return `Differs at ${indices.length.toLocaleString("en")} indices: ${listed}${more}`;
}

const highlight = "rounded-sm bg-wrong/15 font-semibold text-wrong underline decoration-wrong";

/**
 * Actual output, with the values that differ from the expected output highlighted. Arrays too
 * big to split into one element per value fall back to plain text plus the summary.
 */
function ActualValue({ expected, actual }: { expected: unknown; actual: unknown }) {
  const labelId = useId();
  const mismatch = findMismatch(expected, actual);
  const text = formatValue(actual);
  const small = text.length <= MAX_BLOCK_CHARS;
  const summary =
    mismatch.kind === "flat" && mismatch.indices.length > 0 ? (
      <p className="text-xs text-wrong">{describeIndices(mismatch.indices)}</p>
    ) : null;
  const label = (
    <p id={labelId} className="text-xs font-medium text-fg-muted">
      Your output
    </p>
  );

  if (
    small &&
    mismatch.kind === "flat" &&
    Array.isArray(actual) &&
    actual.length <= MAX_HIGHLIGHTED_VALUES
  ) {
    const differs = new Set(mismatch.indices);
    return (
      <div className="flex min-w-0 flex-col gap-1">
        {label}
        <pre aria-labelledby={labelId} className={blockClasses}>
          [
          {actual.map((value, index) => (
            <span key={index}>
              {index > 0 ? ", " : ""}
              <span className={differs.has(index) ? highlight : undefined}>
                {formatValue(value)}
              </span>
            </span>
          ))}
          ]
        </pre>
        {summary}
      </div>
    );
  }
  if (small && mismatch.kind === "scalar" && mismatch.differs) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        {label}
        <pre aria-labelledby={labelId} className={blockClasses}>
          <span className={highlight}>{text}</span>
        </pre>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <OutputBlock label="Your output" text={text} />
      {summary}
    </div>
  );
}

/** A program case: stdin, expected and actual stdout as plain text, and the program's stderr. */
function ProgramCaseDetail({ testCase }: { testCase: CaseResultDto }) {
  const showComparison = testCase.status === "passed" || testCase.status === "failed";
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-1.5 text-xs text-fg-muted">
        <StatusIcon status={testCase.status} />
        <span>
          {testCase.name} · {STATUS_ICON[testCase.status].label} ·{" "}
          {formatRuntime(testCase.runtimeMs)}
        </span>
      </p>
      <OutputBlock label="Input (stdin)" text={outputText(stdinOf(testCase.inputs))} />
      {showComparison ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <OutputBlock label="Expected output" text={outputText(testCase.expected)} />
          <OutputBlock label="Your output" text={outputText(testCase.actual)} />
        </div>
      ) : null}
      {testCase.stdout ? <OutputBlock label="Standard error" text={testCase.stdout} /> : null}
      {testCase.error ? (
        <OutputBlock label="Error" text={testCase.error} className="text-error" />
      ) : null}
    </div>
  );
}

function CaseDetail({ testCase }: { testCase: CaseResultDto }) {
  const showComparison = testCase.status === "passed" || testCase.status === "failed";
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-1.5 text-xs text-fg-muted">
        <StatusIcon status={testCase.status} />
        <span>
          {testCase.name} · {STATUS_ICON[testCase.status].label} ·{" "}
          {formatRuntime(testCase.runtimeMs)}
        </span>
      </p>
      {testCase.inputs ? <OutputBlock label="Inputs" text={formatValue(testCase.inputs)} /> : null}
      {showComparison ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <OutputBlock label="Expected" text={formatValue(testCase.expected)} />
          {testCase.status === "failed" ? (
            <ActualValue expected={testCase.expected} actual={testCase.actual} />
          ) : (
            <OutputBlock label="Your output" text={formatValue(testCase.actual)} />
          )}
        </div>
      ) : null}
      {testCase.stdout ? <OutputBlock label="Printed output" text={testCase.stdout} /> : null}
      {testCase.error ? (
        <OutputBlock label="Error" text={testCase.error} className="text-error" />
      ) : null}
    </div>
  );
}

function CaseList({ cases, program }: { cases: CaseResultDto[]; program: boolean }) {
  const Detail = program ? ProgramCaseDetail : CaseDetail;
  const visible = cases.filter((c) => !c.hidden);
  const hidden = cases.filter((c) => c.hidden);
  const firstFailing = visible.find((c) => c.status !== "passed") ?? visible[0];
  return (
    <div className="flex flex-col gap-3">
      {visible.length > 0 && firstFailing ? (
        <Tabs defaultValue={firstFailing.id}>
          <TabsList aria-label="Case results" className="flex-wrap gap-1.5 border-b-0">
            {visible.map((testCase, index) => (
              <TabsTrigger
                key={testCase.id}
                value={testCase.id}
                className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs data-[state=active]:border-accent data-[state=active]:bg-accent-soft"
              >
                <StatusIcon status={testCase.status} />
                Case {index + 1}
                <span className="sr-only">, {STATUS_ICON[testCase.status].label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {visible.map((testCase) => (
            <TabsContent key={testCase.id} value={testCase.id} className="pt-3">
              <Detail testCase={testCase} />
            </TabsContent>
          ))}
        </Tabs>
      ) : null}
      {hidden.length > 0 ? (
        <ul aria-label="Hidden tests" className="grid gap-1 text-xs sm:grid-cols-2">
          {hidden.map((testCase) => (
            <li key={testCase.id} className="flex items-center gap-1.5 text-fg-muted">
              <StatusIcon status={testCase.status} />
              {testCase.name} — {STATUS_ICON[testCase.status].label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** "Failed on test N": the first test, hidden ones included, that did not pass. */
function firstFailure(cases: CaseResultDto[]): number | null {
  const index = cases.findIndex((c) => c.status !== "passed");
  return index < 0 ? null : index + 1;
}

function Banner({
  mode,
  result,
  onRetry,
  program,
  place,
}: {
  mode: "run" | "submit";
  result: RunResultDto | SubmitResultDto;
  onRetry: () => void;
  program: boolean;
  place?: CityPlace;
}) {
  const { verdict } = result;
  const failedOn = program && verdict !== "internal_error" ? firstFailure(result.cases) : null;
  const accepted = verdict === "accepted";
  const firstSolve = mode === "submit" && "firstSolve" in result && result.firstSolve;
  return (
    // Named briefly: the status region in the workspace already announces the full verdict.
    <div
      id={VERDICT_BANNER_ID}
      tabIndex={-1}
      role="group"
      aria-label={mode === "run" ? "Run result" : "Submission result"}
      className={cn(
        "flex items-center justify-between gap-4 rounded-xl px-5 py-4",
        accepted ? "bg-accepted/12" : "bg-surface-2",
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <VerdictBadge verdict={VERDICTS[verdict].badge} size="lg" />
          <span className="text-sm font-semibold text-fg-muted">
            {mode === "run" ? "Run" : "Submission"}
          </span>
          {needsDetailLabel(verdict) ? (
            <span className="text-sm font-semibold">{VERDICTS[verdict].label}</span>
          ) : null}
          <span className="text-sm text-fg-muted tabular-nums">
            {result.passed} / {result.total} passed · {formatRuntime(result.runtimeMs)}
          </span>
          {failedOn ? (
            <span className="text-sm text-fg-muted">Failed on test {failedOn}</span>
          ) : null}
          {firstSolve ? <Badge tone="accent">First solve!</Badge> : null}
        </div>
        {accepted && mode === "submit" ? (
          <p className="text-sm text-fg-muted">
            Every test passed, hidden ones included.
            {place && firstSolve ? " This problem is now a lit block in your city." : null}
          </p>
        ) : null}
        {verdict === "internal_error" ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-fg-muted">
              {result.stderr.slice(0, MAX_BLOCK_CHARS) || "The judge hit a problem on its side."}
            </p>
            <Button size="sm" variant="secondary" onClick={onRetry}>
              Retry
            </Button>
          </div>
        ) : result.stderr ? (
          <OutputBlock label="Error output" text={result.stderr} className="text-error" />
        ) : null}
      </div>
      {accepted && mode === "submit" && place ? (
        <LitBlock {...place} firstSolve={firstSolve} />
      ) : null}
    </div>
  );
}

/** What went wrong, and what to do about it. `id` makes it the place focus moves to. */
function ErrorNotice({
  id,
  label,
  error,
  retryLabel = "Try again",
  onRetry,
  signInHref,
}: {
  id?: string;
  label: string;
  error: FriendlyError;
  retryLabel?: string;
  onRetry: () => void;
  signInHref: string;
}) {
  return (
    <div
      id={id}
      tabIndex={-1}
      role="group"
      aria-label={label}
      className="flex flex-col items-start gap-2 rounded-lg border border-danger/40 bg-danger/5 px-4 py-3"
    >
      <p className="flex items-center gap-2 text-sm font-semibold">
        <AlertIcon className="text-danger" />
        {error.title}
      </p>
      <p className="text-sm text-fg-muted">{error.message}</p>
      {error.action === "sign-in" ? (
        <Link href={signInHref} className={buttonClasses("primary", "sm")}>
          Sign in
        </Link>
      ) : null}
      {error.action === "retry" ? (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

interface ResultsPanelProps {
  /** A program problem: cases show stdin and stdout text, and the first failing test. */
  program?: boolean;
  outcome: Outcome;
  /** What is in flight, or null when nothing is. */
  busyLabel: string | null;
  onRetry: () => void;
  signInHref: string;
  /** Where the problem stands in the viewer's city; left out in a contest. */
  place?: CityPlace;
}

/** The latest run or submit: a verdict banner, then each case. */
export function ResultsPanel({
  program = false,
  outcome,
  busyLabel,
  onRetry,
  signInHref,
  place,
}: ResultsPanelProps) {
  if (outcome.status === "idle") {
    return busyLabel ? (
      <div className="flex items-center gap-2 py-6 text-sm text-fg-muted">
        <Spinner /> {busyLabel}
      </div>
    ) : (
      <EmptyState
        title="No results yet"
        description="Run your code (Ctrl+Enter) to check it against the test cases, or submit it (Ctrl+Shift+Enter) for grading."
      />
    );
  }
  return (
    <div aria-busy={busyLabel !== null} className="flex flex-col gap-4">
      {busyLabel ? (
        <p className="flex items-center gap-2 text-xs text-fg-muted">
          <Spinner /> {busyLabel}
        </p>
      ) : null}
      {outcome.status === "error" ? (
        <ErrorNotice
          id={VERDICT_BANNER_ID}
          label={outcome.mode === "run" ? "Run failed" : "Submission failed"}
          error={outcome.error}
          onRetry={onRetry}
          signInHref={signInHref}
        />
      ) : (
        // Keyed by run, so case selection starts fresh with each result.
        <div key={outcome.seq} className="flex flex-col gap-4">
          <Banner
            mode={outcome.mode}
            result={outcome.result}
            onRetry={onRetry}
            program={program}
            // The city lights a block once the solve is saved.
            place={outcome.status === "unsaved" ? undefined : place}
          />
          {outcome.status === "unsaved" ? (
            <ErrorNotice
              label="Not saved"
              error={outcome.error}
              retryLabel="Save again"
              onRetry={onRetry}
              signInHref={signInHref}
            />
          ) : null}
          <CaseList cases={outcome.result.cases} program={program} />
        </div>
      )}
    </div>
  );
}
