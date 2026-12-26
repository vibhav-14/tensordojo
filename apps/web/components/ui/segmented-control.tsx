"use client";

import { useEffect, useEffectEvent, useId, useRef } from "react";
import { cn } from "@/lib/cn";

interface SegmentedControlProps<T extends string> {
  legend: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Keep the legend for screen readers only, where the choices speak for themselves. */
  hideLegend?: boolean;
}

/** One-of-n choice as a native radio group: Tab reaches it, arrow keys move the choice. */
export function SegmentedControl<T extends string>({
  legend,
  value,
  options,
  onChange,
  hideLegend = false,
}: SegmentedControlProps<T>) {
  const name = useId();
  const group = useRef<HTMLFieldSetElement>(null);
  // Radios work before the page's scripts have loaded, and React keeps a choice made then
  // without reporting it: pass it on once.
  const reportEarlyChoice = useEffectEvent(() => {
    const checked = group.current?.querySelector<HTMLInputElement>("input:checked")?.value;
    if (checked !== undefined && checked !== value) onChange(checked as T);
  });
  useEffect(() => reportEarlyChoice(), []);
  return (
    <fieldset ref={group} className="min-w-0">
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-sm font-medium text-fg"}>
        {legend}
      </legend>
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
              // A browser must not restore an old choice over the current value.
              autoComplete="off"
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
