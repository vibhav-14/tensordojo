import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { InboxIcon } from "@/components/icons";

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  /** Usually a Button that lets the user get out of the empty state. */
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, icon, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center",
        className,
      )}
    >
      <div className="text-fg-subtle">{icon ?? <InboxIcon width={28} height={28} />}</div>
      <p className="text-base font-semibold text-fg">{title}</p>
      {description ? <p className="max-w-sm text-sm text-fg-muted">{description}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
