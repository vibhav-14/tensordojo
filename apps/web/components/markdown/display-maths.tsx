"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

/**
 * A display formula. KaTeX cannot break one across lines, so a formula wider than the text
 * scrolls inside its own box. Only while it does is it a focus stop, for the arrow keys: a
 * lesson can hold dozens of formulas, and Tab should not visit the ones that fit.
 */
export function DisplayMaths(props: ComponentProps<"span">) {
  const box = useRef<HTMLSpanElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = box.current!;
    const measure = () => setScrolls(element.scrollWidth > element.clientWidth);
    measure();
    // The box changes with the window or an opened panel, the formula once its fonts load.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return (
    <span
      {...props}
      ref={box}
      {...(scrolls ? { tabIndex: 0, role: "group", "aria-label": "Formula" } : {})}
    />
  );
}
