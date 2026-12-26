import Link from "next/link";
import { Wordmark } from "./logo";
import { SECTIONS } from "./sections";

export function SiteFooter() {
  return (
    <footer className="bg-ground">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <Wordmark />
          <p className="text-fg-muted">Free and open source. No paid plan.</p>
        </div>
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-8 text-fg-muted sm:grid-cols-3 lg:grid-cols-4"
        >
          {SECTIONS.map(({ href, label }) => (
            <Link key={href} href={href} className="py-1.5 hover:text-fg hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
