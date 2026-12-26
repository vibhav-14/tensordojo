import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function StudyPlanNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">StopIteration: no such plan</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">
        We could not find that study plan
      </h1>
      <p className="text-fg-muted">
        It may have been retired, or the link has a typo. The plans we offer today are all on one
        page.
      </p>
      <Button asChild>
        <Link href="/study-plans">See all study plans</Link>
      </Button>
    </div>
  );
}
