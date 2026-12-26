"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/** True when `pathname` is `href` or a page below it (/learn/a/b is in the Learn section). */
export function inSection(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** A link to a section, marked aria-current="page" while the reader is in it. */
export function NavLink({
  href,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const current = inSection(usePathname() ?? "", href);
  return <Link href={href} aria-current={current ? "page" : undefined} {...props} />;
}
