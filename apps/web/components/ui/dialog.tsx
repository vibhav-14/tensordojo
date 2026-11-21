"use client";

import type { ReactNode } from "react";
import { Dialog as RadixDialog } from "radix-ui";
import { cn } from "@/lib/cn";
import { CrossIcon } from "@/components/icons";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

interface DialogContentProps {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Modal content with a title (required for an accessible name), focus trap and Escape to close. */
export function DialogContent({ title, description, children, className }: DialogContentProps) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
      <RadixDialog.Content
        className={cn(
          "fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-lg",
          className,
        )}
        // Radix warns when there is no Description unless aria-describedby is explicitly unset.
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <RadixDialog.Title className="pr-8 text-lg font-semibold text-fg">
          {title}
        </RadixDialog.Title>
        {description ? (
          <RadixDialog.Description className="mt-1.5 text-sm text-fg-muted">
            {description}
          </RadixDialog.Description>
        ) : null}
        <div className="mt-5">{children}</div>
        <RadixDialog.Close
          aria-label="Close dialog"
          className="absolute top-4 right-4 rounded-sm p-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <CrossIcon />
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
