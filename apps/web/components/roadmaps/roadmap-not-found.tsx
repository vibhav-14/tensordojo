import Link from "next/link";
import { Button } from "@/components/ui/button";

/** A roadmap that does not exist or was retired; the page's not-found and the client share it. */
export function RoadmapNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">KeyError: no such roadmap</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">We could not find that roadmap</h1>
      <p className="text-fg-muted">
        It may have been retired, or the link has a typo. Every roadmap we offer today is on one
        page.
      </p>
      <Button asChild>
        <Link href="/roadmaps">See all roadmaps</Link>
      </Button>
    </div>
  );
}
