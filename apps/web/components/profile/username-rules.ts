// Mirrors apps/api/src/profiles/username.ts so most mistakes are caught while typing. The API
// checks again and has the final word (it alone knows which names are taken).

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 24;

const USERNAME_SHAPE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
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

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/** The first rule `raw` breaks, as a sentence, or null when it is a valid username. */
export function usernameError(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (username.length < MIN_USERNAME_LENGTH || username.length > MAX_USERNAME_LENGTH) {
    return `Usernames are ${MIN_USERNAME_LENGTH} to ${MAX_USERNAME_LENGTH} characters long.`;
  }
  if (!USERNAME_SHAPE.test(username)) {
    return "Use only letters, numbers and hyphens, and start and end with a letter or number.";
  }
  if (username.includes("--")) return "Hyphens cannot come two in a row.";
  if (RESERVED_USERNAMES.has(username)) return "That username is reserved. Please choose another.";
  return null;
}
