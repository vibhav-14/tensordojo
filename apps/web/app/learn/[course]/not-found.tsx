import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function CourseNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">KeyError: no such course</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">We could not find that course</h1>
      <p className="text-fg-muted">
        It may have been retired, or the link has a typo. Every course we teach today is on the
        study home.
      </p>
      <Button asChild>
        <Link href="/learn">See all courses</Link>
      </Button>
    </div>
  );
}
