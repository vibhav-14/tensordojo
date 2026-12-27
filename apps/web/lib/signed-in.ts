import { useSyncExternalStore } from "react";
import { SIGNED_IN_COOKIE } from "@tensordojo/shared";

// The cookie the API sets next to the session cookie, which scripts cannot read. Without it there
// is nobody signed in, so the site needs no API at all to show itself to a visitor.

const listeners = new Set<() => void>();

const hasCookie = () =>
  document.cookie.split("; ").some((cookie) => cookie === `${SIGNED_IN_COOKIE}=1`);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab may have signed in or out.
  window.addEventListener("focus", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("focus", listener);
  };
}

/** Call when a request may have changed the cookie: browsers do not report that everywhere. */
export function signedInMayHaveChanged(): void {
  for (const listener of listeners) listener();
}

/**
 * Whether this browser may be signed in; false means a visitor for sure. Undefined in a built page
 * and while it hydrates, where nobody can know.
 */
export const useMaybeSignedIn = (): boolean | undefined =>
  useSyncExternalStore<boolean | undefined>(subscribe, hasCookie, () => undefined);
