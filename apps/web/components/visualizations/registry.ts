"use client";

import type { ComponentType } from "react";
import dynamic from "next/dynamic";
import { VisualizationSkeleton } from "./visualization-skeleton";

// Content names a visualisation by key (`visualization:` in problem.yaml, a lab in a lesson or
// content/labs/labs.yaml, which must list exactly these keys). Each one is its own
// chunk, loaded only when a page shows it, and client-only: they are interactive SVG with no
// server-rendered value. registry-content.test.ts fails if content names a key missing here.
type Loader = () => Promise<{ default: ComponentType }>;

const LOADERS: Record<string, Loader> = {
  "activation-explorer": () => import("./activation-explorer"),
  "softmax-temperature": () => import("./softmax-temperature"),
  "gradient-descent-path": () => import("./gradient-descent-path"),
  "set-operations": () => import("./set-operations"),
  "summation-explorer": () => import("./summation-explorer"),
  "matrix-transform-2d": () => import("./matrix-transform-2d"),
  "least-squares-fit": () => import("./least-squares-fit"),
  "bias-variance-polyfit": () => import("./bias-variance-polyfit"),
  "decision-boundary": () => import("./decision-boundary"),
  "gaussian-ellipse": () => import("./gaussian-ellipse"),
  "pca-projector": () => import("./pca-projector"),
  "threshold-and-roc": () => import("./threshold-and-roc"),
  "vector-playground": () => import("./vector-playground"),
  "eigen-direction-finder": () => import("./eigen-direction-finder"),
  "svd-stretch": () => import("./svd-stretch"),
  "bayes-updater": () => import("./bayes-updater"),
};

export const VISUALIZATION_KEYS: readonly string[] = Object.keys(LOADERS);

// A lazy component remembers a failed import for good, so retrying needs a new one.
const components = new Map<string, ComponentType>();

/** The component for a key, or null for no key or one this build does not know. */
export function getVisualization(key: string | null): ComponentType | null {
  if (key === null || !Object.hasOwn(LOADERS, key)) return null;
  let component = components.get(key);
  if (!component) {
    component = dynamic(LOADERS[key]!, { ssr: false, loading: VisualizationSkeleton });
    components.set(key, component);
  }
  return component;
}

/** Drops a key's component after its chunk failed, so the next getVisualization loads again. */
export function forgetVisualization(key: string): void {
  components.delete(key);
}
