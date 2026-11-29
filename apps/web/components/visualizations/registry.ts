"use client";

import type { ComponentType } from "react";
import dynamic from "next/dynamic";
import { VisualizationSkeleton } from "./visualization-skeleton";

// Content names a visualisation by key (`visualization:` in problem.yaml). Each one is its own
// chunk, loaded only when a page shows it, and client-only: they are interactive SVG with no
// server-rendered value. registry.test.ts fails if content names a key that is missing here.
const lazy = (load: () => Promise<{ default: ComponentType }>) =>
  dynamic(load, { ssr: false, loading: VisualizationSkeleton });

const REGISTRY: Record<string, ComponentType> = {
  "activation-explorer": lazy(() => import("./activation-explorer")),
  "softmax-temperature": lazy(() => import("./softmax-temperature")),
  "gradient-descent-path": lazy(() => import("./gradient-descent-path")),
};

export const VISUALIZATION_KEYS: readonly string[] = Object.keys(REGISTRY);

/** The component for a key, or null for no key or one this build does not know. */
export function getVisualization(key: string | null): ComponentType | null {
  return key !== null && Object.hasOwn(REGISTRY, key) ? REGISTRY[key]! : null;
}
