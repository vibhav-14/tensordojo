import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LessonNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">KeyError: no such lesson</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">We could not find that lesson</h1>
      <p className="text-fg-muted">
        It may have moved to another course or been retired, or the link has a typo. The study home
        lists every course and its lessons.
      </p>
      <Button asChild>
        <Link href="/learn">See all courses</Link>
      </Button>
    </div>
  );
}
