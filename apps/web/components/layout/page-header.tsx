import type { ReactNode } from "react";

/** The top of a page that lists or explains something: its name and what is on it. */
export function PageHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em] text-balance [overflow-wrap:anywhere] sm:text-5xl">
        {title}
      </h1>
      <p className="max-w-[60ch] text-lg text-pretty text-fg-muted">{children}</p>
    </header>
  );
}
