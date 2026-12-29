import { useSyncExternalStore } from "react";
import { SIGNED_IN_COOKIE } from "@tensordojo/shared";

// The cookie the API sets next to the session cookie, which scripts cannot read. Without it there
// is nobody signed in, so the site needs no API at all to show itself to a visitor.

const listeners = new Set<() => void>();

const hasCookie = () =>
  document.cookie.split("; ").some((cookie) => cookie === `${SIGNED_IN_COOKIE}=1`);

/** Call when a request may have changed the cookie: browsers do not report that everywhere. */
export function signedInMayHaveChanged(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  // Another tab may have signed in or out. One event listener for everybody: React renders between
  // two of them, and part of the page would then still belong to the previous user.
  if (listeners.size === 0) window.addEventListener("focus", signedInMayHaveChanged);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("focus", signedInMayHaveChanged);
  };
}

/**
 * Whether this browser may be signed in; false means a visitor for sure. Undefined in a built page
 * and while it hydrates, where nobody can know.
 */
export const useMaybeSignedIn = (): boolean | undefined =>
  useSyncExternalStore<boolean | undefined>(subscribe, hasCookie, () => undefined);
