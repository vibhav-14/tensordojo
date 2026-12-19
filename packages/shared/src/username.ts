// Username rules, shared so the API (which decides) and the web form (which checks while the
// user types) can never disagree. A username is the public handle in /profiles/<username>
// and on the leaderboard, so it must be URL-safe, unambiguous, and never shadow a route.

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 24;

const USERNAME_SHAPE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * Words that name a route segment of the web app (present or planned), a role or the product,
 * so nobody can pose as the site itself. Add a segment here when a new top-level route ships.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "about",
  "account",
  "admin",
  "administrator",
  "api",
  "auth",
  "billing",
  "compete",
  "contact",
  "dashboard",
  "explore",
  "help",
  "home",
  "leaderboard",
  "login",
  "logout",
  "me",
  "moderator",
  "new",
  "notes",
  "null",
  "official",
  "plans",
  "potd",
  "privacy",
  "problem",
  "problem-list",
  "problems",
  "profile",
  "profiles",
  "root",
  "search",
  "security",
  "settings",
  "sign-in",
  "sign-out",
  "sign-up",
  "signin",
  "signout",
  "signup",
  "staff",
  "starred",
  "stars",
  "study-plan",
  "study-plans",
  "styleguide",
  "submissions",
  "support",
  "system",
  "tag",
  "tags",
  "tensordojo",
  "terms",
  "topics",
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
