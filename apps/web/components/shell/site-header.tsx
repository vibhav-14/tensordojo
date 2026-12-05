import Link from "next/link";
import { cn } from "@/lib/cn";
import { Wordmark } from "./logo";
import { NavLink } from "./nav-link";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

// Each link appears from the width where it still fits beside the logo and controls, most used
// first; the footer links every section, so nothing is out of reach on a narrow screen.
const NAV_LINKS = [
  { href: "/problems", label: "Problems", shownFrom: "inline-flex" },
  { href: "/learn", label: "Learn", shownFrom: "hidden sm:inline-flex" },
  { href: "/roadmaps", label: "Roadmaps", shownFrom: "hidden sm:inline-flex" },
  { href: "/labs", label: "Labs", shownFrom: "hidden md:inline-flex" },
  { href: "/study-plans", label: "Study plans", shownFrom: "hidden md:inline-flex" },
  { href: "/notation", label: "Notation", shownFrom: "hidden lg:inline-flex" },
  { href: "/leaderboard", label: "Leaderboard", shownFrom: "hidden lg:inline-flex" },
  { href: "/topics/map", label: "Topic map", shownFrom: "hidden lg:inline-flex" },
] as const;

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
        <Link href="/" aria-label="TensorDojo home" className="shrink-0 rounded-md">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="flex min-w-0 items-center gap-1">
          {NAV_LINKS.map(({ href, label, shownFrom }) => (
            <NavLink
              key={href}
              href={href}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg aria-[current=page]:text-fg",
                shownFrom,
              )}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
