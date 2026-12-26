import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "@/lib/cn";

export const fieldClasses =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle transition-colors hover:border-fg-subtle disabled:opacity-50 aria-[invalid=true]:border-danger";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
}

export function Input({ className, type = "text", ...props }: InputProps) {
  return <input type={type} className={cn(fieldClasses, className)} {...props} />;
}
