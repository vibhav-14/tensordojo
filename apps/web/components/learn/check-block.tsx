"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { CheckIcon, CrossIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { fieldClasses } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { isAccepted, type CheckQuestion } from "./directives";
import { MarkdownText } from "./markdown-text";

// A self-check is for the reader alone: nothing is sent to the API, and the state resets when
// the page reloads.

type Verdict = "right" | "wrong" | "missing";

const VERDICT_TEXT: Record<Verdict, string> = {
  right: "Correct.",
  wrong: "Not quite.",
  missing: "",
};

function Shell({
  questionId,
  question,
  children,
}: {
  questionId: string;
  question: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={questionId}
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-wider text-fg-subtle uppercase">Check yourself</p>
        <div id={questionId} className="font-medium [&>p]:m-0">
          <MarkdownText>{question}</MarkdownText>
        </div>
      </div>
      {children}
    </section>
  );
}

/** The verdict and explanation, in a live region so screen readers hear the result. */
function Feedback({
  verdict,
  explanation,
  answer,
  missingText,
}: {
  verdict: Verdict | null;
  explanation: string | null;
  answer?: string | null;
  missingText: string;
}) {
  return (
    // Always in the DOM (never display: none), so the first verdict is announced too.
    <div role="status" aria-live="polite" className="flex flex-col gap-2">
      {verdict === "missing" ? <p className="text-sm text-fg-muted">{missingText}</p> : null}
      {verdict === "right" || verdict === "wrong" ? (
        <p
          className={cn(
            "flex items-center gap-2 font-semibold",
            verdict === "right" ? "text-accepted" : "text-wrong",
          )}
        >
          {verdict === "right" ? (
            <CheckIcon width={18} height={18} strokeWidth={2.5} />
          ) : (
            <CrossIcon width={18} height={18} strokeWidth={2.5} />
          )}
          {VERDICT_TEXT[verdict]}
        </p>
      ) : null}
      {answer ? (
        <p className="text-sm">
          <span className="font-semibold">Answer: </span>
          {answer}
        </p>
      ) : null}
      {explanation ? (
        <div className="border-l-2 border-border-strong pl-3 text-sm text-fg-muted">
          <MarkdownText>{explanation}</MarkdownText>
        </div>
      ) : null}
    </div>
  );
}

function ChoiceCheck({ question }: { question: Extract<CheckQuestion, { kind: "choice" }> }) {
  const questionId = useId();
  const name = useId();
  const [selected, setSelected] = useState<number | null>(null);
  // The choice the last "Check" judged; cleared when the reader picks again.
  const [checked, setChecked] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);

  const verdict: Verdict | null = missing
    ? "missing"
    : checked === null
      ? null
      : checked === question.answer
        ? "right"
        : "wrong";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMissing(selected === null);
    setChecked(selected);
  };

  return (
    <Shell questionId={questionId} question={question.question}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div role="radiogroup" aria-labelledby={questionId} className="flex flex-col gap-2">
          {question.choices.map((choice, index) => {
            const isChecked = checked === index;
            return (
              <label
                key={index}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 transition-colors",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                  selected === index
                    ? "border-accent bg-accent-soft"
                    : "border-border hover:border-border-strong",
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={index}
                  checked={selected === index}
                  onChange={() => {
                    setSelected(index);
                    setChecked(null);
                    setMissing(false);
                  }}
                  className="size-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0 flex-1">
                  {/* A choice that is only maths has no text name for every reader; this gives one. */}
                  <span className="sr-only">Choice {index + 1}: </span>
                  <MarkdownText inline>{choice}</MarkdownText>
                </span>
                {isChecked ? (
                  index === question.answer ? (
                    <CheckIcon className="shrink-0 text-accepted" aria-hidden="true" />
                  ) : (
                    <CrossIcon className="shrink-0 text-wrong" aria-hidden="true" />
                  )
                ) : null}
              </label>
            );
          })}
        </div>
        <div>
          <Button type="submit" variant="secondary" size="sm">
            Check
          </Button>
        </div>
      </form>
      <Feedback
        verdict={verdict}
        explanation={verdict === "right" || verdict === "wrong" ? question.explanation : null}
        missingText="Pick an answer first."
      />
    </Shell>
  );
}

function FreeCheck({ question }: { question: Extract<CheckQuestion, { kind: "free" }> }) {
  const questionId = useId();
  const inputId = useId();
  const [attempt, setAttempt] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [revealed, setRevealed] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (attempt.trim() === "") setVerdict("missing");
    else setVerdict(isAccepted(attempt, question) ? "right" : "wrong");
  };

  const showExplanation = revealed || verdict === "right";
  return (
    <Shell questionId={questionId} question={question.question}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor={inputId} className="text-sm font-medium text-fg-muted">
          Your answer
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={inputId}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={attempt}
            onChange={(event) => {
              setAttempt(event.target.value);
              setVerdict(null);
            }}
            className={cn(fieldClasses, "min-w-0 flex-1 basis-48")}
          />
          <Button type="submit" variant="secondary">
            Check
          </Button>
          <Button
            variant="ghost"
            aria-expanded={revealed}
            onClick={() => setRevealed((open) => !open)}
          >
            {revealed ? "Hide answer" : "Show answer"}
          </Button>
        </div>
      </form>
      <Feedback
        verdict={verdict}
        answer={revealed ? question.answer : null}
        explanation={showExplanation ? question.explanation : null}
        missingText="Type an answer first."
      />
    </Shell>
  );
}

/** An interactive self-check question: multiple choice or free response. */
export function CheckBlock({ question }: { question: CheckQuestion }) {
  return question.kind === "choice" ? (
    <ChoiceCheck question={question} />
  ) : (
    <FreeCheck question={question} />
  );
}
