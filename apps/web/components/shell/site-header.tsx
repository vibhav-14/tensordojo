import Link from "next/link";
import { Wordmark } from "./logo";
import { NavLink } from "./nav-link";
import { SECTIONS } from "./sections";
import { SectionsMenu } from "./sections-menu";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 bg-ground">
      <a
        href="#main"
        className="sr-only rounded-md bg-action px-3 py-2 text-action-fg focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" aria-label="TensorDojo home" className="shrink-0 rounded-md">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="ml-auto flex h-full items-center gap-1 lg:gap-3">
          {SECTIONS.filter((section) => section.inHeader).map(({ href, label }) => (
            <NavLink
              key={href}
              href={href}
              className="hidden h-full items-center border-y-3 border-transparent px-2.5 font-medium whitespace-nowrap text-fg-muted transition-colors hover:text-fg aria-[current=page]:border-b-accent aria-[current=page]:text-fg md:inline-flex"
            >
              {label}
            </NavLink>
          ))}
          <SectionsMenu />
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
