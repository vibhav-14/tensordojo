// Username rules. A username is the public handle in /profiles/<username> and on the
// leaderboard, so it must be URL-safe, unambiguous, and never shadow a route of the site.
// apps/web/components/profile/username-rules.ts mirrors these rules for live form feedback;
// the API's answer is the one that counts.

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 24;

const USERNAME_SHAPE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** Words that name a route, a role or the product, so nobody can pose as the site itself. */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "about",
  "account",
  "admin",
  "administrator",
  "api",
  "auth",
  "billing",
  "contact",
  "dashboard",
  "help",
  "leaderboard",
  "login",
  "logout",
  "me",
  "moderator",
  "new",
  "null",
  "official",
  "potd",
  "privacy",
  "problem-list",
  "problems",
  "profile",
  "profiles",
  "root",
  "security",
  "settings",
  "signin",
  "signout",
  "signup",
  "staff",
  "study-plans",
  "styleguide",
  "support",
  "system",
  "tensordojo",
  "terms",
  "undefined",
  "user",
  "users",
]);

export type UsernameCheck = { ok: true; username: string } | { ok: false; message: string };

/** The canonical form of what someone typed: trimmed and lowercased. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Normalizes `raw` and checks every rule, returning the first broken rule as a sentence. */
export function checkUsername(raw: string): UsernameCheck {
  const username = normalizeUsername(raw);
  if (username.length < MIN_USERNAME_LENGTH || username.length > MAX_USERNAME_LENGTH) {
    return {
      ok: false,
      message: `Usernames are ${MIN_USERNAME_LENGTH} to ${MAX_USERNAME_LENGTH} characters long.`,
    };
  }
  if (!USERNAME_SHAPE.test(username)) {
    return {
      ok: false,
      message: "Use only letters, numbers and hyphens, and start and end with a letter or number.",
    };
  }
  if (username.includes("--")) {
    return { ok: false, message: "Hyphens cannot come two in a row." };
  }
  if (RESERVED_USERNAMES.has(username)) {
    return { ok: false, message: "That username is reserved. Please choose another." };
  }
  return { ok: true, username };
}
