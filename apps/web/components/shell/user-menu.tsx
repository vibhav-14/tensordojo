"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { buttonClasses } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/toast";
import { authClient } from "@/lib/auth-client";
import { useAfterSignOut, useSession, type SessionUser } from "@/lib/session";

// Wide enough for the "Sign in" button, so swapping it for the account menu shifts nothing.
const SLOT_CLASSES = "flex min-w-[4.5rem] justify-end";

/** The auth page, coming back here afterwards (home sends people on to the default). */
function signInHref(pathname: string): string {
  if (pathname === "/" || pathname.startsWith("/auth")) return "/auth";
  return `/auth?redirect=${encodeURIComponent(pathname)}`;
}

/** Right-hand account slot of the top navigation: a sign-in link, or the account menu. */
export function UserMenu() {
  // While the session loads this shows the sign-in link, the right answer for most visitors
  // and what the server renders: the header is usable (and its keyboard order stable) before
  // the API answers, and the reserved width keeps the swap to the account menu from shifting it.
  const { user } = useSession();
  const pathname = usePathname();

  return (
    <div className={SLOT_CLASSES}>
      {user ? (
        <AccountMenu user={user} />
      ) : (
        <Link href={signInHref(pathname)} className={buttonClasses("secondary", "sm")}>
          Sign in
        </Link>
      )}
    </div>
  );
}

function AccountMenu({ user }: { user: SessionUser }) {
  const afterSignOut = useAfterSignOut();
  const toast = useToast();
  const router = useRouter();

  async function signOut() {
    const failed = await authClient.signOut().then(
      ({ error }) => error !== null,
      () => true, // network failure: the API was not reached
    );
    if (failed) {
      toast({ title: "Could not sign out", description: "Please try again.", tone: "danger" });
      return;
    }
    await afterSignOut();
    // Pages also hold parts the server rendered for this user, such as a "Solved" tick.
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${user.name}`}
        className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent uppercase transition-colors hover:bg-surface-2"
      >
        {Array.from(user.name.trim())[0] ?? Array.from(user.email)[0]}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-w-64">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate text-sm text-fg">{user.name}</span>
          <span className="truncate font-normal">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          {/* Without a username the profile is private, so the way to it is choosing one. */}
          <Link href={user.username ? `/profiles/${user.username}` : "/settings"}>
            Your profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
