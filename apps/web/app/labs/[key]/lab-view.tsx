"use client";

import { useState } from "react";
import { LoadBoundary } from "@/components/visualizations/load-boundary";
import { forgetVisualization, getVisualization } from "@/components/visualizations/registry";

/**
 * The registered visualisation for a lab, loaded lazily (its own chunk) inside an error
 * boundary with a retry, the same way the problem workspace's Explore card loads one.
 */
export function LabView({ labKey }: { labKey: string }) {
  // Bumped by Retry: remounts the boundary, and getVisualization hands out a fresh component.
  const [attempt, setAttempt] = useState(0);
  const Visualization = getVisualization(labKey);
  if (!Visualization) {
    return (
      <p className="text-sm text-fg-muted">
        This lab is not available in this version of the site.
      </p>
    );
  }
  return (
    <LoadBoundary
      key={attempt}
      what="lab"
      onRetry={() => {
        forgetVisualization(labKey);
        setAttempt((n) => n + 1);
      }}
    >
      <Visualization />
    </LoadBoundary>
  );
}
