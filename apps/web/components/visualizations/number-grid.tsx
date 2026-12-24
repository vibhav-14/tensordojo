"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { useSvgId } from "./controls";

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
export function parseEntry(text: string, limit: number): number | null {
  if (text.trim() === "") return null;
  const value = Number(text);
  return Number.isFinite(value) && Math.abs(value) <= limit ? value : null;
}

/**
 * Number boxes in two columns: the keyboard way to set what a drag or a preset also sets.
 * A box shows the value in use unless it holds unfinished text, which stays until it parses
 * or the box loses focus.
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
    const value = parseEntry(text, limit);
    if (value === null) {
      setDrafts((current) => ({ ...current, [key]: text }));
      return;
    }
    clearDraft(key);
    onCommit(key, value);
  };
  const anyInvalid = cells.some(({ key }) => drafts[key] !== undefined);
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
        <div className="grid grid-cols-2 gap-1.5">
          {cells.map(({ key, label }) => {
            const draft = drafts[key];
            return (
              <Input
                key={key}
                type="number"
                inputMode="decimal"
                aria-label={label}
                min={-limit}
                max={limit}
                step={step}
                value={draft ?? String(values[key])}
                aria-invalid={draft !== undefined || undefined}
                aria-describedby={draft !== undefined ? errorId : undefined}
                onChange={(event) => edit(key, event.target.value)}
                onBlur={() => clearDraft(key)}
                className="w-24 font-mono tabular-nums"
              />
            );
          })}
        </div>
        {bracket("r")}
      </div>
      <p className="mt-1.5 text-xs text-fg-muted">{hint}</p>
      {anyInvalid ? (
        <p id={errorId} className="mt-1.5 text-sm text-danger">
          Enter a number between −{limit} and {limit}; the last valid value is used until then.
        </p>
      ) : null}
    </fieldset>
  );
}
