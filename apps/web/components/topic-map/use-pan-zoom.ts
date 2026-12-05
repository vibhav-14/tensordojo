"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export interface Transform {
  x: number;
  y: number;
  k: number;
}

export const MIN_SCALE = 0.25;
export const MAX_SCALE = 2;
const BUTTON_ZOOM = 1.25;
const WHEEL_ZOOM_SPEED = 0.002;
/** Pointer travel, in pixels, before a press counts as a drag rather than a click. */
const DRAG_THRESHOLD = 4;
/** The smallest scale "fit" goes to: below it labels are unreadable, so it pans instead. */
const FIT_MIN_SCALE = 0.6;
const FIT_PADDING = 16;

const clamp = (k: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, k));

/** `t` zoomed to scale `k` around the viewport point (px, py), which stays put. */
export function zoomAround(t: Transform, k: number, px: number, py: number): Transform {
  const next = clamp(k);
  const ratio = next / t.k;
  return { k: next, x: px - (px - t.x) * ratio, y: py - (py - t.y) * ratio };
}

/** The scale and offset that show a `width` x `height` drawing in the viewport, from its top. */
export function fitTransform(
  width: number,
  height: number,
  viewWidth: number,
  viewHeight: number,
): Transform {
  if (width === 0 || height === 0 || viewWidth === 0) return { x: 0, y: 0, k: 1 };
  const k = Math.min(
    1,
    Math.max(
      FIT_MIN_SCALE,
      Math.min((viewWidth - FIT_PADDING) / width, (viewHeight - FIT_PADDING) / height),
    ),
  );
  // Centre a drawing that fits; otherwise start at its top-left corner.
  const x = width * k < viewWidth ? (viewWidth - width * k) / 2 : 0;
  const y = height * k < viewHeight ? (viewHeight - height * k) / 2 : 0;
  return { x, y, k };
}

/**
 * Pan and zoom for an SVG drawing inside `viewport`: drag with a mouse or one finger to pan,
 * pinch or Ctrl/Cmd + wheel to zoom (a plain wheel keeps scrolling the page), and buttons via
 * the returned functions. `wasDrag()` tells a click handler to ignore the click that ends a pan.
 */
export function usePanZoom(viewport: RefObject<HTMLElement | null>, width: number, height: number) {
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, k: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const travel = useRef(0);

  const viewSize = useCallback(() => {
    const el = viewport.current;
    return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 0, h: 0 };
  }, [viewport]);

  const fit = useCallback(() => {
    const { w, h } = viewSize();
    setTransform(fitTransform(width, height, w, h));
  }, [viewSize, width, height]);

  // Fit once the viewport has a size, and again whenever the drawing changes (a new filter).
  useEffect(fit, [fit]);

  const zoomBy = useCallback(
    (factor: number) => {
      const { w, h } = viewSize();
      setTransform((t) => zoomAround(t, t.k * factor, w / 2, h / 2));
    },
    [viewSize],
  );

  /** Pans by the least amount that brings the drawing's box (x, y, w, h) fully into view. */
  const reveal = useCallback(
    (bx: number, by: number, bw: number, bh: number) => {
      const { w, h } = viewSize();
      setTransform((t) => {
        const left = t.x + bx * t.k;
        const top = t.y + by * t.k;
        const right = left + bw * t.k;
        const bottom = top + bh * t.k;
        let { x, y } = t;
        if (left < FIT_PADDING) x += FIT_PADDING - left;
        else if (right > w - FIT_PADDING) x -= right - (w - FIT_PADDING);
        if (top < FIT_PADDING) y += FIT_PADDING - top;
        else if (bottom > h - FIT_PADDING) y -= bottom - (h - FIT_PADDING);
        return x === t.x && y === t.y ? t : { ...t, x, y };
      });
    },
    [viewSize],
  );

  // React's wheel listener is passive, so Ctrl + wheel could not stop the browser's own zoom.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED);
      setTransform((t) =>
        zoomAround(t, t.k * factor, event.clientX - rect.left, event.clientY - rect.top),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [viewport]);

  const onPointerDown = useCallback((event: React.PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) {
      dragged.current = false;
      travel.current = 0;
    }
  }, []);

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      const previous = pointers.current.get(event.pointerId);
      if (!previous) return;
      const current = { x: event.clientX, y: event.clientY };
      if (pointers.current.size === 1) {
        const dx = current.x - previous.x;
        const dy = current.y - previous.y;
        travel.current += Math.abs(dx) + Math.abs(dy);
        if (travel.current > DRAG_THRESHOLD) {
          if (!dragged.current) (event.currentTarget as Element).setPointerCapture(event.pointerId);
          dragged.current = true;
          setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
        }
      } else if (pointers.current.size === 2) {
        const [other] = [...pointers.current].filter(([id]) => id !== event.pointerId);
        const o = other![1];
        const before = Math.hypot(previous.x - o.x, previous.y - o.y);
        const after = Math.hypot(current.x - o.x, current.y - o.y);
        const rect = viewport.current?.getBoundingClientRect();
        if (before > 0 && rect) {
          dragged.current = true;
          const mx = (current.x + o.x) / 2 - rect.left;
          const my = (current.y + o.y) / 2 - rect.top;
          setTransform((t) => zoomAround(t, (t.k * after) / before, mx, my));
        }
      }
      pointers.current.set(event.pointerId, current);
    },
    [viewport],
  );

  const onPointerUp = useCallback((event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
  }, []);

  const wasDrag = useCallback(() => dragged.current, []);

  return {
    transform,
    fit,
    zoomIn: () => zoomBy(BUTTON_ZOOM),
    zoomOut: () => zoomBy(1 / BUTTON_ZOOM),
    reveal,
    wasDrag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}
