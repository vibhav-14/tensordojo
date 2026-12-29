/**
 * A cookie the API sets and clears together with the session cookie, which scripts cannot read.
 * It only says that there is a session, so that the site asks the API who a visitor is when they
 * may be signed in, and never otherwise. It proves nothing: the API ignores it.
 */
export const SIGNED_IN_COOKIE = "tensordojo.signed_in";
