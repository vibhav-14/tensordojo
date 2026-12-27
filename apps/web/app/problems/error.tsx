"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function ProblemsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("Problem list error", error);
  }, [error]);

  // refresh() fetches the page's data again; reset() clears this boundary once it has.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6"
    >
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">
        The problem list is unavailable
      </h1>
      <p className="text-fg-muted">
        Something went wrong while showing the catalogue. Trying again usually helps; if it keeps
        happening, please report it.
      </p>
      {error.digest ? (
        <p className="font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>
      ) : null}
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
