"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckIcon, CrossIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Four of the cases of the "stable-softmax" problem. Only the last needs the shift. */
const CASES = ["Small vector", "Equal logits", "Batch of rows", "Large logits"] as const;
const STEP_MS = 260;

const K = ({ children }: { children: string }) => (
  <span className="text-(--syntax-keyword)">{children}</span>
);
const F = ({ children }: { children: string }) => (
  <span className="text-(--syntax-function)">{children}</span>
);
const N = ({ children }: { children: string }) => (
  <span className="text-(--syntax-number)">{children}</span>
);

/**
 * A replay of solving one problem: the textbook softmax overflows on one case, and one line
 * fixes it. Nothing is sent to the judge; the results are what it answers for these two versions.
 */
export function RunDemo() {
  const [fixed, setFixed] = useState(false);
  /** Cases answered so far; null before the first run. */
  const [shown, setShown] = useState<number | null>(null);
  const running = shown !== null && shown < CASES.length;
  const done = shown === CASES.length;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setShown((n) => (n ?? 0) + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [running, shown]);

  return (
    <figure className="min-w-0 overflow-hidden rounded-xl border border-border bg-code">
      <figcaption className="border-b border-border px-5 py-3 text-sm font-semibold">
        Numerically stable softmax
        <span className="block font-normal text-fg-muted">A replay, with four of its cases</span>
      </figcaption>
      <pre
        tabIndex={0}
        aria-label="Example solution"
        className="overflow-x-auto px-5 py-5 font-mono text-[0.9rem] leading-7"
      >
        <code>
          <K>def</K> <F>stable_softmax</F>(logits):{"\n"}
          {"    "}z = np.<F>asarray</F>(logits, <F>float</F>){"\n"}
          {fixed ? (
            <span className="-mx-5 block bg-accepted/15 px-5">
              {"    "}z = z - z.<F>max</F>(axis=<N>-1</N>, keepdims=<N>True</N>)
            </span>
          ) : null}
          {"    "}e = np.<F>exp</F>(z){"\n"}
          {"    "}
          <K>return</K> e / e.<F>sum</F>(axis=<N>-1</N>, keepdims=<N>True</N>)
        </code>
      </pre>
      <div className="flex flex-col gap-4 border-t border-border p-5">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {CASES.map((name, i) => {
            const answered = shown !== null && i < shown;
            const passed = fixed || i < CASES.length - 1;
            return (
              <li
                key={name}
                className={cn("flex items-center gap-2", answered ? "text-fg" : "text-fg-muted")}
              >
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-[5px] border-2",
                    !answered && "border-border-strong",
                    answered && passed && "border-action bg-action text-action-fg",
                    answered && !passed && "border-wrong text-wrong",
                  )}
                >
                  {answered ? (
                    passed ? (
                      <CheckIcon width={14} height={14} strokeWidth={3.5} />
                    ) : (
                      <CrossIcon width={14} height={14} strokeWidth={3.5} />
                    )
                  ) : null}
                </span>
                {name}
                {answered ? <span className="sr-only">{passed ? "passed" : "failed"}</span> : null}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          {/* One button throughout, never disabled, so a keyboard user's focus stays on it. */}
          <Button
            variant={done && fixed ? "secondary" : "primary"}
            aria-disabled={running}
            className="aria-disabled:opacity-60"
            onClick={() => {
              if (running) return;
              setFixed(done && !fixed);
              setShown(done && fixed ? null : 0);
            }}
          >
            {!done && !fixed
              ? "Run the tests"
              : done && fixed
                ? "Start over"
                : "Fix it and run again"}
          </Button>
          {done && fixed ? (
            <Button asChild>
              <Link href="/problems/stable-softmax">Solve it yourself</Link>
            </Button>
          ) : null}
          <p role="status" className="text-sm text-pretty text-fg-muted">
            {done
              ? fixed
                ? "Every case passes. One line did it."
                : "Large logits gave nan: exp(1000) is too big for a float."
              : null}
          </p>
        </div>
      </div>
    </figure>
  );
}
