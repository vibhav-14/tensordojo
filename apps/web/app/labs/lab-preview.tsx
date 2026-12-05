import type { ReactNode } from "react";

// A small static glyph per lab for the index, drawn in the lab's own visual language. Purely
// decorative: the title and summary beside it say what the lab is.
const GLYPHS: Record<string, ReactNode> = {
  "activation-explorer": <path d="M4 40 C 20 40, 22 8, 44 8" fill="none" />,
  "softmax-temperature": (
    <>
      <rect x={6} y={26} width={8} height={16} />
      <rect x={18} y={10} width={8} height={32} />
      <rect x={30} y={20} width={8} height={22} />
    </>
  ),
  "gradient-descent-path": (
    <>
      <ellipse cx={24} cy={24} rx={18} ry={9} fill="none" />
      <ellipse cx={24} cy={24} rx={9} ry={4.5} fill="none" />
      <path d="M8 12 L14 30 L20 18 L24 24" fill="none" />
    </>
  ),
  "set-operations": (
    <>
      <circle cx={18} cy={24} r={12} fill="none" />
      <circle cx={30} cy={24} r={12} fill="none" />
    </>
  ),
  "summation-explorer": (
    <>
      <rect x={6} y={36} width={6} height={6} />
      <rect x={15} y={30} width={6} height={12} />
      <rect x={24} y={20} width={6} height={22} />
      <rect x={33} y={8} width={6} height={34} />
    </>
  ),
  "matrix-transform-2d": (
    <>
      <path d="M8 40 L24 32 L40 8 L24 16 Z" fill="none" />
      <path d="M8 40 L24 32 M8 40 L24 16" fill="none" />
    </>
  ),
};

const FALLBACK = <rect x={8} y={8} width={32} height={32} rx={6} fill="none" />;

export function LabPreview({ labKey }: { labKey: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden
      className="size-12 shrink-0 rounded-md border border-border bg-bg p-1.5 text-accent"
      fill="currentColor"
      fillOpacity={0.35}
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {GLYPHS[labKey] ?? FALLBACK}
    </svg>
  );
}
