import { createContext, use } from "react";
import type { Palette } from "./palette";

/** The stage's colours, provided inside its canvas, which outer React contexts do not reach. */
export const PaletteContext = createContext<Palette | null>(null);

export function useStagePalette(): Palette {
  const palette = use(PaletteContext);
  if (!palette) throw new Error("useStagePalette must be used inside a Stage");
  return palette;
}
