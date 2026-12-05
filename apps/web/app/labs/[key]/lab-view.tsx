"use client";

import { Component, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { forgetVisualization, getVisualization } from "@/components/visualizations/registry";

/** Catches a lab that fails to load or render, so only the lab's panel shows the failure. */
class LabBoundary extends Component<
  { onRetry: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted"
      >
        <p>Couldn&apos;t load this lab.</p>
        <Button variant="secondary" size="sm" onClick={this.props.onRetry}>
          Retry
        </Button>
      </div>
    );
  }
}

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
    <LabBoundary
      key={attempt}
      onRetry={() => {
        forgetVisualization(labKey);
        setAttempt((n) => n + 1);
      }}
    >
      <Visualization />
    </LabBoundary>
  );
}
