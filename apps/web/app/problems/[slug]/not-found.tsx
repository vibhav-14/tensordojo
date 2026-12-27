import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ProblemNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">KeyError: no such problem</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">We could not find that problem</h1>
      <p className="text-fg-muted">
        It may have been renamed or retired, or the link has a typo. Every problem we have is in the
        catalogue.
      </p>
      <Button asChild>
        <Link href="/problems">Browse problems</Link>
      </Button>
    </div>
  );
}
