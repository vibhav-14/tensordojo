"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { useSvgId } from "./controls";
import type { Matrix } from "./matrix-math";

interface NumberGridProps<K extends string> {
  legend: string;
  hint: string;
  cells: readonly { key: K; label: string }[];
  values: Record<K, number>;
  /** Called with each typed value that is a number in range; others wait in the box. */
  onCommit: (key: K, value: number) => void;
  limit: number;
  step: number;
  /** Draw the cells between matrix brackets. */
  brackets?: boolean;
}

/** A typed entry within [-limit, limit], or null while the box holds something else. */
function parseEntry(text: string, limit: number): number | null {
  if (text.trim() === "") return null;
  // "-0" parses to minus zero; + 0 turns it into plain zero.
  const value = Number(text) + 0;
  return Number.isFinite(value) && Math.abs(value) <= limit ? value : null;
}

/**
 * Number boxes in two columns: the keyboard way to set what a drag or a preset also sets.
 * While it is being edited a box keeps the reader's own text ("-0" on the way to "-0.5"), as
 * long as that text is unfinished or still means the value in use.
 */
export function NumberGrid<K extends string>({
  legend,
  hint,
  cells,
  values,
  onCommit,
  limit,
  step,
  brackets = false,
}: NumberGridProps<K>) {
  const [drafts, setDrafts] = useState<Partial<Record<K, string>>>({});
  const errorId = useSvgId();
  const clearDraft = (key: K) =>
    setDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  const edit = (key: K, text: string) => {
    setDrafts((current) => ({ ...current, [key]: text }));
    const value = parseEntry(text, limit);
    if (value !== null) onCommit(key, value);
  };
  const boxes = cells.map(({ key, label }) => {
    const draft = drafts[key];
    const parsed = draft === undefined ? null : parseEntry(draft, limit);
    const invalid = draft !== undefined && parsed === null;
    const keepDraft = invalid || parsed === values[key];
    return { key, label, invalid, text: keepDraft ? draft! : String(values[key]) };
  });
  const bracket = (side: "l" | "r") =>
    brackets ? (
      <span
        aria-hidden
        className={cn(
          "w-1.5 border-y-2 border-fg-muted",
          side === "l" ? "rounded-l-sm border-l-2" : "rounded-r-sm border-r-2",
        )}
      />
    ) : null;

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium text-fg">{legend}</legend>
      <div className="flex items-stretch gap-1.5">
        {bracket("l")}
        <div className="grid max-w-52 grid-cols-2 gap-1.5">
          {boxes.map(({ key, label, invalid, text }) => (
            <Input
              key={key}
              type="number"
              inputMode="decimal"
              aria-label={label}
              min={-limit}
              max={limit}
              step={step}
              value={text}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => edit(key, event.target.value)}
              onBlur={() => clearDraft(key)}
              className="font-mono tabular-nums"
            />
          ))}
        </div>
        {bracket("r")}
      </div>
      <p className="mt-1.5 text-xs text-fg-muted">{hint}</p>
      {boxes.some(({ invalid }) => invalid) ? (
        <p id={errorId} className="mt-1.5 text-sm text-danger">
          Enter a number between −{limit} and {limit}; the last valid value is used until then.
        </p>
      ) : null}
    </fieldset>
  );
}

const MATRIX_ENTRY_LIMIT = 3;
const MATRIX_ENTRY_STEP = 0.1;
const MATRIX_CELLS: readonly { key: keyof Matrix; label: string }[] = [
  { key: "a", label: "Row 1, column 1" },
  { key: "b", label: "Row 1, column 2" },
  { key: "c", label: "Row 2, column 1" },
  { key: "d", label: "Row 2, column 2" },
];

/** The entries of a 2x2 matrix as number boxes. */
export function MatrixGrid({
  matrix,
  hint,
  onCommit,
}: {
  matrix: Matrix;
  hint?: string;
  onCommit: (cell: keyof Matrix, value: number) => void;
}) {
  return (
    <NumberGrid
      legend="Matrix A"
      hint={`Each entry from −${MATRIX_ENTRY_LIMIT} to ${MATRIX_ENTRY_LIMIT}.${hint ? ` ${hint}` : ""}`}
      cells={MATRIX_CELLS}
      values={{ a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d }}
      onCommit={onCommit}
      limit={MATRIX_ENTRY_LIMIT}
      step={MATRIX_ENTRY_STEP}
      brackets
    />
  );
}
