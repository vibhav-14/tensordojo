"use client";

import { useUrlSearch } from "@/lib/url-search";
import { AuthForm } from "./auth-form";
import { safeRedirect } from "./redirect";

/** The form the URL asks for: ?mode=signup, and ?redirect= for where to go afterwards. */
export function AuthPanel() {
  const search = useUrlSearch();
  const mode = search.get("mode") === "signup" ? "signup" : "signin";
  // key: switching modes starts a fresh form instead of carrying errors across.
  return <AuthForm key={mode} mode={mode} redirectTo={safeRedirect(search.get("redirect"))} />;
}
