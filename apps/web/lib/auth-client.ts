import { createAuthClient } from "better-auth/react";
import { apiBaseUrl } from "./api";

/**
 * better-auth's browser client for sign-in, sign-up and sign-out against the API's
 * /api/auth/*. Read the signed-in user with `useSession()` from lib/session, not from here.
 */
export const authClient = createAuthClient({
  baseURL: apiBaseUrl(),
  basePath: "/api/auth",
  fetchOptions: { credentials: "include" },
});
