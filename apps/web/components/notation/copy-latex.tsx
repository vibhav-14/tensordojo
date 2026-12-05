"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** How long "Copied" stays before the button reads "Copy LaTeX" again. */
const CONFIRM_MS = 2000;

type Status = "idle" | "copied" | "failed";

const SPOKEN: Record<Status, string> = {
  idle: "",
  copied: "Copied",
  failed: "Could not copy; select the source instead",
};

/** The LaTeX source with a button that copies it and says so through a polite live region. */
export function CopyLatex({ latex, label }: { latex: string; label: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(latex);
      setStatus("copied");
    } catch {
      // A blocked clipboard (permissions, insecure origin): the source is on screen to select.
      setStatus("failed");
    }
    timer.current = setTimeout(() => setStatus("idle"), CONFIRM_MS);
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <code className="min-w-0 rounded-sm bg-code px-1.5 py-0.5 font-mono text-xs break-all text-fg">
        {latex}
      </code>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => void copy()}
        // Starts with the visible text, so a voice-control user can say what they see.
        aria-label={`${status === "copied" ? "Copied" : "Copy"} LaTeX for ${label}`}
      >
        {status === "copied" ? <CheckIcon width={14} height={14} /> : null}
        {status === "copied" ? "Copied" : "Copy LaTeX"}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {SPOKEN[status]}
      </span>
    </div>
  );
}
