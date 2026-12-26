import Link from "next/link";
import { LogoMark } from "./logo";

// Every section, so a narrow screen (where the header shows only Problems) reaches them all.
const FOOTER_LINKS = [
  { href: "/problems", label: "Problems" },
  { href: "/compete", label: "Compete" },
  { href: "/learn", label: "Learn" },
  { href: "/roadmaps", label: "Roadmaps" },
  { href: "/study-plans", label: "Study plans" },
  { href: "/topics/map", label: "Topic map" },
  { href: "/labs", label: "Labs" },
  { href: "/library", label: "Library" },
  { href: "/sims", label: "Simulations" },
  { href: "/problem-list", label: "Topics" },
  { href: "/leaderboard", label: "Leaderboard" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="inline-flex items-center gap-2">
          <LogoMark className="size-4" />
          TensorDojo is open source. Practice ML by building it.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
          {FOOTER_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-fg">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
