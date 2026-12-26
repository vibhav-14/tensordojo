import { cn } from "@/lib/cn";

/** The TensorDojo mark: a 3x3 tensor with one cell lit, the one you are solving. */
export function LogoMark({ className }: { className?: string }) {
  const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ row, col })));
  return (
    <svg
      viewBox="0 0 28 28"
      className={cn("size-7", className)}
      aria-hidden="true"
      focusable="false"
    >
      {cells.map(({ row, col }) => {
        const lit = row === 1 && col === 2;
        return (
          <rect
            key={`${row}-${col}`}
            x={col * 10}
            y={row * 10}
            width="8"
            height="8"
            rx="2"
            fill={lit ? "var(--logo-lit)" : "currentColor"}
            opacity={lit ? 1 : 0.7}
          />
        );
      })}
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 text-fg">
      <LogoMark />
      <span className="text-xl font-extrabold tracking-[-0.03em]">tensordojo</span>
    </span>
  );
}
