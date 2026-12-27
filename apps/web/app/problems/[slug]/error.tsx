"use client";

import Link from "next/link";
import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function ProblemError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("Problem page error", error);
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
      <p className="font-mono text-sm text-fg-subtle">ConnectionError</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">This problem did not load</h1>
      <p className="text-fg-muted">
        We could not reach the problem service just now. Any code you wrote here is saved in this
        browser, so nothing is lost. Try again in a moment.
      </p>
      {error.digest ? (
        <p className="font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>
      ) : null}
      <div className="flex gap-2">
        <Button onClick={retry}>Try again</Button>
        <Button asChild variant="secondary">
          <Link href="/problems">Back to problems</Link>
        </Button>
      </div>
    </div>
  );
}
