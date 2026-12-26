"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled page error", error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6"
    >
      <p className="font-mono text-sm text-fg-subtle">RuntimeError</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Something went wrong</h1>
      <p className="text-fg-muted">
        This page hit an unexpected error. Trying again usually helps; if it keeps happening, please
        report it.
      </p>
      {error.digest ? (
        <p className="font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>
      ) : null}
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
