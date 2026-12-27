import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LabNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">KeyError: no such lab</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">We could not find that lab</h1>
      <p className="text-fg-muted">
        It may have been renamed or retired, or the link has a typo. Every lab we offer is listed on
        one page.
      </p>
      <Button asChild>
        <Link href="/labs">See all labs</Link>
      </Button>
    </div>
  );
}
