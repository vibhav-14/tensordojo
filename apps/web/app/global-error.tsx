"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

/**
 * Last-resort boundary for errors thrown by the root layout itself. It replaces the whole
 * document, so it renders its own <html> and keeps the theme script and tokens.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled root layout error", error);
  }, [error]);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh items-center justify-center bg-bg px-4 text-fg">
        <div role="alert" className="flex max-w-md flex-col items-start gap-4">
          <p className="font-mono text-sm text-fg-subtle">FatalError</p>
          <h1 className="text-3xl font-extrabold tracking-[-0.03em]">TensorDojo failed to load</h1>
          <p className="text-fg-muted">
            Something broke before the page could start. Reloading usually fixes it.
          </p>
          {error.digest ? (
            <p className="font-mono text-xs text-fg-subtle">Reference: {error.digest}</p>
          ) : null}
          <Button onClick={reset}>Try again</Button>
        </div>
      </body>
    </html>
  );
}
