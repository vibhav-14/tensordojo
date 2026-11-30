import Link from "next/link";
import { LogoMark } from "./logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="inline-flex items-center gap-2">
          <LogoMark className="size-4" />
          TensorDojo is open source. Practice ML by building it.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/problems" className="hover:text-fg">
            Problems
          </Link>
          <Link href="/study-plans" className="hover:text-fg">
            Study plans
          </Link>
          <Link href="/problem-list" className="hover:text-fg">
            Topics
          </Link>
          <Link href="/leaderboard" className="hover:text-fg">
            Leaderboard
          </Link>
        </nav>
      </div>
    </footer>
  );
}
