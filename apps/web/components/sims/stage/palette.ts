import { useMemo, useSyncExternalStore } from "react";
import { readTheme, subscribeTheme } from "@/lib/theme";

const TOKENS = {
  background: "--bg",
  surface: "--surface-2",
  grid: "--border",
  gridStrong: "--border-strong",
  neutral: "--fg-muted",
  accent: "--accent",
  amber: "--medium",
  pink: "--verdict-error",
  green: "--verdict-accepted",
  danger: "--danger",
} as const;

export type Tone = keyof typeof TOKENS;
export type Palette = Record<Tone, string>;

/** Which CSS variable a tone is, for DOM and 2-D canvas drawing. */
export const toneVariable = (tone: Tone) => TOKENS[tone];

/** The site's colour tokens as rgb() strings, because three.js cannot parse oklch(). */
function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const toRgb = (token: string) => {
    if (!context) return "rgb(128, 128, 128)";
    context.fillStyle = style.getPropertyValue(token).trim();
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };
  return Object.fromEntries(
    Object.entries(TOKENS).map(([tone, token]) => [tone, toRgb(token)]),
  ) as Palette;
}

/** The palette of the current theme; client-only. */
export function usePalette(): Palette {
  const theme = useSyncExternalStore(subscribeTheme, readTheme);
  // `theme` is what decides the values the CSS variables hold, so it is the cache key.
  return useMemo(() => readPalette(), [theme]);
}
