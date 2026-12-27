import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SimNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">KeyError: no such simulation</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">
        We could not find that simulation
      </h1>
      <p className="text-fg-muted">
        The link may have a typo. Every simulation we offer is listed on one page.
      </p>
      <Button asChild>
        <Link href="/sims">See all simulations</Link>
      </Button>
    </div>
  );
}
