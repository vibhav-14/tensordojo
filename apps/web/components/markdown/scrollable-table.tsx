"use client";

import type { ComponentProps } from "react";
import { useScrolls } from "./use-scrolls";

/** A table that scrolls inside its own box when it is too wide, instead of widening the page. */
export function ScrollableTable({ children, className }: ComponentProps<"table">) {
  const { box, scrolls } = useScrolls<HTMLDivElement>();
  return (
    <div
      ref={box}
      className="table-scroll"
      {...(scrolls ? { tabIndex: 0, role: "group", "aria-label": "Table" } : {})}
    >
      <table className={className}>{children}</table>
    </div>
  );
}
