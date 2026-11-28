"use client";

import { Checkbox as RadixCheckbox } from "radix-ui";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { CheckIcon } from "@/components/icons";

export interface CheckboxProps {
  label: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function Checkbox({ label, onCheckedChange, className, ...props }: CheckboxProps) {
  const id = useId();
  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <RadixCheckbox.Root
        id={id}
        onCheckedChange={(state) => onCheckedChange?.(state === true)}
        className="flex size-4.5 shrink-0 items-center justify-center rounded-sm border border-border-strong bg-surface transition-colors disabled:opacity-50 data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-accent-fg"
        {...props}
      >
        <RadixCheckbox.Indicator>
          <CheckIcon width={12} height={12} strokeWidth={3} />
        </RadixCheckbox.Indicator>
      </RadixCheckbox.Root>
      <label htmlFor={id} className="text-sm text-fg select-none">
        {label}
      </label>
    </div>
  );
}
