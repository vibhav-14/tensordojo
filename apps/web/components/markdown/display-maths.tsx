"use client";

import type { ComponentProps } from "react";
import { useScrolls } from "./use-scrolls";

/**
 * A display formula. KaTeX cannot break one across lines, so a formula wider than the text
 * scrolls inside its own box.
 */
export function DisplayMaths(props: ComponentProps<"span">) {
  const { box, scrolls } = useScrolls<HTMLSpanElement>();
  return (
    <span
      {...props}
      ref={box}
      {...(scrolls ? { tabIndex: 0, role: "group", "aria-label": "Formula" } : {})}
    />
  );
}
