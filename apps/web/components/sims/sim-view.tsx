"use client";

import { useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import { LoadBoundary } from "@/components/visualizations/load-boundary";
import { VisualizationSkeleton } from "@/components/visualizations/visualization-skeleton";
import type { SimKey } from "./sims";

// Each sim is a chunk of its own, and its scene, which brings three.js, is another. Neither
// loads outside the sim pages.
const LOADERS: Record<SimKey, () => Promise<{ default: ComponentType }>> = {
  "two-link-arm": () => import("./two-link-arm"),
  "kalman-1d": () => import("./kalman-1d"),
  "quadrotor-attitude": () => import("./quadrotor-attitude"),
};

const load = (simKey: SimKey) =>
  dynamic(LOADERS[simKey], { ssr: false, loading: VisualizationSkeleton });

/** The interactive simulation for a key, loaded lazily, with a retry if its code fails to load. */
export function SimView({ simKey }: { simKey: SimKey }) {
  // A lazy component remembers a failed import for good, so Retry makes a new one.
  const [{ Sim, attempt }, setLoaded] = useState(() => ({ Sim: load(simKey), attempt: 0 }));
  return (
    <LoadBoundary
      key={attempt}
      what="simulation"
      onRetry={() => setLoaded({ Sim: load(simKey), attempt: attempt + 1 })}
    >
      <Sim />
    </LoadBoundary>
  );
}
