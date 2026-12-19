import { ClockIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { contestPhase, formatCountdown } from "./format";

/**
 * "Starts in", "Ends in" or "Ended", counted on the server's clock (`now` from useServerNow).
 * role="timer" keeps screen readers from announcing every tick.
 */
export function ContestTimer({
  now,
  startsAt,
  endsAt,
  className,
}: {
  now: number;
  startsAt: string;
  endsAt: string;
  className?: string;
}) {
  const phase = contestPhase(now, startsAt, endsAt);
  const label =
    phase === "upcoming" ? "Starts in" : phase === "running" ? "Ends in" : "Contest ended";
  const target = phase === "upcoming" ? startsAt : endsAt;
  return (
    <p
      role="timer"
      className={cn(
        "inline-flex items-center gap-2 font-medium tabular-nums",
        phase === "running" ? "text-accent" : "text-fg-muted",
        className,
      )}
    >
      <ClockIcon width={16} height={16} />
      <span>{label}</span>
      {phase === "ended" ? null : (
        <span className="font-mono">{formatCountdown(Date.parse(target) - now)}</span>
      )}
    </p>
  );
}
