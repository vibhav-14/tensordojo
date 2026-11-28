import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";

/**
 * Right-hand account slot of the top navigation.
 *
 * Seam for the auth slice: replace this component's body with the session-aware menu
 * (signed in: avatar + DropdownMenu; signed out: this link). The shell renders only
 * `<UserMenu />` and passes nothing, so the swap touches this file alone.
 */
export function UserMenu() {
  return (
    <Link href="/auth" className={buttonClasses("secondary", "sm")}>
      Sign in
    </Link>
  );
}
