"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/** An id that is safe inside url(#...) references, which React's useId output is not. */
export function useSvgId(): string {
  return `viz${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** How the value is shown next to the label and announced while the slider moves. */
  format: (value: number) => string;
}

/** A labelled native range input: arrow keys, Page Up/Down and Home/End work out of the box. */
export function Slider({ label, value, min, max, step, onChange, format }: SliderProps) {
  const id = useId();
  const text = format(value);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium text-fg">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-xs text-fg-muted tabular-nums">
          {text}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-6 w-full cursor-pointer accent-accent"
      />
    </div>
  );
}

interface SegmentedControlProps<T extends string> {
  legend: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** One-of-n choice as a native radio group: Tab reaches it, arrow keys move the choice. */
export function SegmentedControl<T extends string>({
  legend,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium text-fg">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative inline-flex min-h-8 cursor-pointer items-center rounded-md border px-2.5 text-sm transition-colors select-none",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              option.value === value
                ? "border-accent bg-accent-soft font-medium text-fg"
                : "border-border text-fg-muted hover:border-border-strong hover:text-fg",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A visually hidden polite live region for useAnnouncer's message. */
export function LiveStatus({ message }: { message: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {message}
    </p>
  );
}

/** The plain-language description every visualisation's figure points at with aria-describedby. */
export function Summary({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="text-sm leading-relaxed text-fg-muted">
      {children}
    </p>
  );
}
