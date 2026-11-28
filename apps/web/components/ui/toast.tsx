"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Toast as RadixToast } from "radix-ui";
import { cn } from "@/lib/cn";
import { CrossIcon } from "@/components/icons";

export type ToastTone = "neutral" | "success" | "danger";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastItem extends ToastInput {
  id: number;
}

const toneClasses: Record<ToastTone, string> = {
  neutral: "border-border",
  success: "border-accepted/50",
  danger: "border-wrong/50",
};

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

/** The app's single toast provider: renders the viewport and exposes `useToast()`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const show = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { ...toast, id }]);
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={show}>
      <RadixToast.Provider swipeDirection="right" duration={5000}>
        {children}
        {toasts.map((toast) => (
          <RadixToast.Root
            key={toast.id}
            onOpenChange={(open) => (open ? undefined : remove(toast.id))}
            className={cn(
              "relative rounded-lg border-l-4 border border-border bg-surface p-4 pr-10 shadow-lg",
              toneClasses[toast.tone ?? "neutral"],
            )}
          >
            <RadixToast.Title className="text-sm font-semibold text-fg">
              {toast.title}
            </RadixToast.Title>
            {toast.description ? (
              <RadixToast.Description className="mt-1 text-sm text-fg-muted">
                {toast.description}
              </RadixToast.Description>
            ) : null}
            <RadixToast.Close
              aria-label="Dismiss notification"
              className="absolute top-3 right-3 rounded-sm p-1 text-fg-muted hover:bg-surface-2 hover:text-fg"
            >
              <CrossIcon width={14} height={14} />
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed right-0 bottom-0 z-50 flex w-full max-w-sm flex-col gap-2 p-4 outline-none" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): (toast: ToastInput) => void {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}
