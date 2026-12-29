import { createAuthClient } from "better-auth/react";
import { apiBaseUrl } from "./api";

/**
 * better-auth's browser client for sign-in, sign-up and sign-out against the API's
 * /api/auth/*. Read the signed-in user with `useSession()` from lib/session, not from here.
 */
export const authClient = createAuthClient({
  // It needs a whole address, also while the page is built, when it sends nothing.
  baseURL:
    apiBaseUrl() || (typeof window === "undefined" ? "http://site.invalid" : location.origin),
  basePath: "/api/auth",
  fetchOptions: { credentials: "include" },
});
