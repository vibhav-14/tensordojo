import { useEffect, useRef, useState } from "react";

/**
 * Says whether a box is narrower than its content, so that it scrolls sideways. A box should be
 * a focus stop, for the arrow keys, only while it does: a lesson can hold dozens of formulas and
 * tables, and Tab should not visit the ones that fit.
 */
export function useScrolls<T extends HTMLElement>() {
  const box = useRef<T>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const element = box.current!;
    const measure = () => setScrolls(element.scrollWidth > element.clientWidth);
    measure();
    // The box changes with the window or an opened panel, the content once its fonts load.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return { box, scrolls };
}
