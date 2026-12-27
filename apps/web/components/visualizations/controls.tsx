"use client";

import { useId } from "react";

export { SegmentedControl } from "@/components/ui/segmented-control";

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
