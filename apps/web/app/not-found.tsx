import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">IndexError: page out of range</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">This page does not exist</h1>
      <p className="text-fg-muted">
        The link may be old, or the address has a typo. The problem set is a good place to start
        again.
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link href="/problems">Browse problems</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Home</Link>
        </Button>
      </div>
    </div>
  );
}
