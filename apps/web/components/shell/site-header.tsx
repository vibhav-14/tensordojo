import Link from "next/link";
import { Wordmark } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur">
      <a
        href="#main"
        className="sr-only rounded-md bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link href="/" aria-label="TensorDojo home" className="rounded-md">
          <Wordmark />
        </Link>
        {/* Below sm only Problems fits beside the logo and controls; the footer links the rest. */}
        <nav aria-label="Main" className="flex items-center gap-1">
          <Link
            href="/problems"
            className="rounded-md px-2.5 py-1.5 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Problems
          </Link>
          <Link
            href="/study-plans"
            className="hidden rounded-md px-2.5 py-1.5 sm:inline-flex text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Study plans
          </Link>
          <Link
            href="/leaderboard"
            className="hidden rounded-md px-2.5 py-1.5 sm:inline-flex text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Leaderboard
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
