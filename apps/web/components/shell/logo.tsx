import { cn } from "@/lib/cn";

/**
 * The TensorDojo mark: a 3x3 tensor grid inside a square frame, with one cell lit
 * (the cell you are solving). Drawn for this project.
 */
export function LogoMark({ className }: { className?: string }) {
  const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ row, col })));
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-6", className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      {cells.map(({ row, col }) => (
        <rect
          key={`${row}-${col}`}
          x={5.5 + col * 4.75}
          y={5.5 + row * 4.75}
          width="3.5"
          height="3.5"
          rx="0.8"
          fill={row === 1 && col === 2 ? "var(--accent)" : "currentColor"}
          opacity={row === 1 && col === 2 ? 1 : 0.55}
        />
      ))}
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2 text-fg">
      <LogoMark />
      <span className="font-mono text-[15px] font-semibold tracking-tight">
        tensor<span className="text-accent">dojo</span>
      </span>
    </span>
  );
}
