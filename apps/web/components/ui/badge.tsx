import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AlertIcon, CheckIcon, ClockIcon, CrossIcon } from "@/components/icons";

export type BadgeTone = "neutral" | "accent";

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-2 text-fg-muted",
  accent: "border-transparent bg-accent-soft text-accent",
};

const badgeBase =
  "inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-1 text-xs font-medium leading-none whitespace-nowrap";

export function Badge({ children, tone = "neutral", className }: BadgeProps) {
  return <span className={cn(badgeBase, toneClasses[tone], className)}>{children}</span>;
}

export type Difficulty = "easy" | "medium" | "hard";

// Each level also gets a distinct number of filled pips, so the badge reads without colour.
const difficultyStyle: Record<Difficulty, { label: string; pips: number; className: string }> = {
  easy: { label: "Easy", pips: 1, className: "text-easy border-easy/40 bg-easy/10" },
  medium: { label: "Medium", pips: 2, className: "text-medium border-medium/40 bg-medium/10" },
  hard: { label: "Hard", pips: 3, className: "text-hard border-hard/40 bg-hard/10" },
};

const PIP_SLOTS = [1, 2, 3] as const;

export function DifficultyBadge({
  difficulty,
  className,
}: {
  difficulty: Difficulty;
  className?: string;
}) {
  const style = difficultyStyle[difficulty];
  return (
    <span
      role="img"
      aria-label={`Difficulty: ${style.label}`}
      className={cn(badgeBase, style.className, className)}
    >
      <span className="flex gap-0.5" aria-hidden="true">
        {PIP_SLOTS.map((slot) => (
          <span
            key={slot}
            className={cn(
              "size-1.5 rounded-full",
              slot <= style.pips ? "bg-current" : "bg-current/25",
            )}
          />
        ))}
      </span>
      <span aria-hidden="true">{style.label}</span>
    </span>
  );
}

export type Verdict = "accepted" | "wrong_answer" | "error" | "pending";

// Each verdict has its own icon shape as well as its colour.
const verdictStyle: Record<Verdict, { label: string; Icon: typeof CheckIcon; className: string }> =
  {
    accepted: {
      label: "Accepted",
      Icon: CheckIcon,
      className: "text-accepted border-accepted/40 bg-accepted/10",
    },
    wrong_answer: {
      label: "Wrong answer",
      Icon: CrossIcon,
      className: "text-wrong border-wrong/40 bg-wrong/10",
    },
    error: { label: "Error", Icon: AlertIcon, className: "text-error border-error/40 bg-error/10" },
    pending: {
      label: "Pending",
      Icon: ClockIcon,
      className: "text-pending border-pending/40 bg-pending/10",
    },
  };

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const { label, Icon, className: toneClass } = verdictStyle[verdict];
  return (
    <span
      role="img"
      aria-label={`Verdict: ${label}`}
      className={cn(badgeBase, toneClass, className)}
    >
      <Icon width={12} height={12} strokeWidth={2.5} />
      <span aria-hidden="true">{label}</span>
    </span>
  );
}
