import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { SIGNED_IN_COOKIE } from "@tensordojo/shared";
import { afterEach, beforeEach } from "vitest";

// Without this cookie a browser is a visitor's and nobody asks who is signed in; with it, the tests
// say who that is by what the session query answers, null for a visitor.
beforeEach(() => {
  if (typeof document !== "undefined") document.cookie = `${SIGNED_IN_COOKIE}=1; path=/`;
});

afterEach(() => {
  if (typeof window === "undefined") return;
  cleanup();
  localStorage.clear();
});

// jsdom lacks a few browser APIs that Radix primitives and CodeMirror call.
if (typeof window !== "undefined") {
  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  // CodeMirror measures the cursor in a timer; without this it throws after a test has passed.
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) satisfies MediaQueryList;
}
