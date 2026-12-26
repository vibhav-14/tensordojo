"use client";

import { ChevronDownIcon, MenuIcon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import { NavLink } from "./nav-link";
import { SECTIONS } from "./sections";

/** The sections the header has no room for: all of them on a phone, the rest on a wide screen. */
export function SectionsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          buttonClasses("ghost", "md"),
          "max-md:size-9 max-md:px-0 md:px-2.5 md:text-base",
        )}
      >
        <MenuIcon width={20} height={20} className="md:hidden" />
        <span className="sr-only md:hidden">Menu</span>
        <span className="hidden md:inline">More</span>
        <ChevronDownIcon width={14} height={14} className="hidden md:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {SECTIONS.map(({ href, label, inHeader }) => (
          <DropdownMenuItem key={href} asChild>
            <NavLink
              href={href}
              className={cn(
                "min-h-10 px-3 font-medium aria-[current=page]:text-accent",
                inHeader && "md:hidden",
              )}
            >
              {label}
            </NavLink>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
