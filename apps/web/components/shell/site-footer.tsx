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
        <nav aria-label="Footer" className="flex gap-4">
          <Link href="/problems" className="hover:text-fg">
            Problems
          </Link>
          <Link href="/styleguide" className="hover:text-fg">
            Styleguide
          </Link>
        </nav>
      </div>
    </footer>
  );
}
