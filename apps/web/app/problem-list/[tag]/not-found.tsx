import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function TopicNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">LookupError: unknown topic</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">
        We have no problems on that topic
      </h1>
      <p className="text-fg-muted">
        The topic may have been renamed, or the link has a typo. Every topic we cover is listed on
        one page.
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link href="/problem-list">See all topics</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/problems">Browse problems</Link>
        </Button>
      </div>
    </div>
  );
}
