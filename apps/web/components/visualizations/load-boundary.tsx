"use client";

import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * Catches a visualisation (a lab) that fails to load or render, so only its own panel shows
 * the failure, with a Retry. `what` names it in the message.
 */
export class LoadBoundary extends Component<
  { onRetry: () => void; what?: string; children: ReactNode },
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
        <p>Couldn&apos;t load the {this.props.what ?? "visualisation"}.</p>
        <Button variant="secondary" size="sm" onClick={this.props.onRetry}>
          Retry
        </Button>
      </div>
    );
  }
}
