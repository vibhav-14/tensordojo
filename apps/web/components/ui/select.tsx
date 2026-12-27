"use client";

import { Select as RadixSelect } from "radix-ui";
import { cn } from "@/lib/cn";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";
import { fieldClasses } from "./input";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  /** Accessible name for the trigger when there is no visible <label>. */
  "aria-label"?: string;
  id?: string;
  disabled?: boolean;
  className?: string;
}

export function Select({
  options,
  placeholder,
  className,
  id,
  "aria-label": ariaLabel,
  ...rootProps
}: SelectProps) {
  // Radix finds the chosen label by rendering the items, which it cannot do on the server: the
  // field would be blank until JavaScript runs. A controlled value is known here already.
  const { value } = rootProps;
  const label = options.find((option) => option.value === value)?.label ?? value;
  return (
    <RadixSelect.Root {...rootProps}>
      <RadixSelect.Trigger
        id={id}
        aria-label={ariaLabel}
        className={cn(fieldClasses, "inline-flex items-center justify-between gap-2", className)}
      >
        <RadixSelect.Value placeholder={placeholder}>{label}</RadixSelect.Value>
        <RadixSelect.Icon className="text-fg-subtle">
          <ChevronDownIcon />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-border bg-surface shadow-lg"
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((option) => (
              <RadixSelect.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-default items-center rounded-sm py-1.5 pr-2 pl-7 text-sm text-fg outline-none select-none data-highlighted:bg-accent-soft data-disabled:opacity-50"
              >
                <RadixSelect.ItemIndicator className="absolute left-2 text-accent">
                  <CheckIcon />
                </RadixSelect.ItemIndicator>
                <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
