# Contest integrity (phase D2)

<!-- prettier-ignore-start -->

What the contest view does to make cheating harder, and what it cannot do. It implements layers 1 and 3 of [the plan](plan-tensor-competes.md#4-anti-cheat-layered-honest-about-limits). The public claim is that rated contests are **monitored and reviewed**, never that they are uncheatable.

## The locked editor (every running contest)

The solve view (`/compete/:slug/:label`) locks its editor while the contest runs ([`locked.ts`](../apps/web/components/editor/locked.ts)). Practice pages never load it.

- **Paste** works only for the text this editor last copied or cut during the page session. CodeMirror's `clipboardOutputFilter` hands us exactly what it puts on the clipboard; a paste is compared with it after normalising line endings (`\r\n` and `\r` become `\n`). Anything else is refused with a short note, as is a paste whose text cannot be read. Only the latest copy is kept, because the system clipboard holds one thing anyway.
- **Drag-and-drop** of text or files into the editor is refused. There is no file import or upload anywhere in the contest view.
- **Autocomplete** offers the language's reserved words and the identifiers already in the buffer, nothing else: the `override` option replaces the language's own sources, including Python's builtins and snippets.
- Spellcheck, autocorrect and autocapitalise stay off.
- Keyboard editing, undo and redo, selection, search and the screen-reader exit hint work as on practice pages.

## Focus and fullscreen log (rated contests only)

A registered entrant of a running rated contest first sees a notice: fullscreen is required; leaving it, switching tabs or windows and blocked pastes are logged with times; people review the logs and nothing is automatic. "Enter fullscreen and start" requests fullscreen. A browser without it (iPhone and iPad) or one that refuses continues anyway, and that is logged as `fullscreen_unavailable`.

While solving, [`IntegrityProvider`](../apps/web/components/contests/integrity.tsx) logs `fullscreen_enter` and `fullscreen_exit`, `visibility_hidden` and `visibility_visible`, `window_blur` and `window_focus`, `paste_blocked` and `drop_blocked`. It lives in the contest's layout, so moving between problems and the scoreboard keeps one session. Leaving fullscreen shows a banner with a way back; from the third exit it says the attempt will be reviewed. It never blocks the editor.

Unrated contests get the locked editor and nothing else: no notice, no fullscreen, no log. The API refuses events for them.

### Storage

- `POST /api/contests/:slug/integrity-events` takes up to 50 events of known types, each with the client's time and a small flat `meta` (at most 4 keys, short strings, numbers or booleans). It needs a signed-in, registered entrant, a running rated contest and a JSON body; it is rate-limited per user.
- Rows go to `contest_integrity_event` with the server's receipt time (`server_ts`), which is the time that counts. The client's time (`client_ts`) is kept for context only.
- The client batches and sends every 10 s, and with `fetch(..., { keepalive: true })` when the tab is hidden or the page goes away. It stays a CORS JSON request (not `sendBeacon`), so another site cannot write to someone's log.
- There is no read route, not even for one's own events. `listIntegrityEvents` in [`integrity.ts`](../apps/api/src/contests/integrity.ts) is the query for the moderators' review view in D3.
- Logged: event type, both times, and for a blocked paste its length in characters (never its text). The screen and camera are never recorded.

## Content-Security-Policy

`next.config.ts` sends this for `/compete/:slug/:label` only ([`csp.ts`](../apps/web/lib/csp.ts)):

| Directive | Value | Why |
|---|---|---|
| `default-src` | `'self'` | Nothing remote unless listed |
| `script-src` | `'self' 'unsafe-inline'`, plus `'unsafe-eval'` in `next dev` | Next streams its payload in inline scripts and the theme script runs before paint; no remote scripts. React's dev build needs eval |
| `style-src` | `'self' 'unsafe-inline'` | CodeMirror and KaTeX set inline styles |
| `img-src`, `font-src` | `'self' data:` (images also `blob:`) | Fonts are self-hosted by `next/font` |
| `connect-src` | `'self'` and the API origin, plus `ws:` in `next dev` | The page talks to us only; hot reload uses a websocket |
| `object-src`, `frame-src` | `'none'` | Nothing embedded |
| `frame-ancestors` | `'none'` | The page cannot be framed |
| `base-uri`, `form-action` | `'self'` | |

The API origin comes from `NEXT_PUBLIC_API_URL` when the config loads, so it is fixed at build time like the client's own API URL.

A header applies to the document it arrived with, and a client-side navigation keeps the old document. So the solve view reloads itself once when it was reached by a client-side navigation from a page without the policy (it checks the navigation entry's URL). After that, moving between the contest's problems and its page stays in the same document, policy and fullscreen included.

Nonces would let `script-src` drop `'unsafe-inline'`; that needs a proxy (middleware) to mint one per request and is left for later.

## What a determined contestant can still do

Said plainly, so nobody overstates these measures:

- Use a second device (a phone, another computer) and type what it shows. Nothing in a browser can see that. Layers 2 and 4 (edit replay, similarity and AI fingerprints) and human review are the answer, not this phase.
- Type code from anywhere by hand, or use an OS-level tool that types keystrokes (an autotyper, some dictation or accessibility software, a mobile keyboard's clipboard suggestions). These arrive as ordinary input, and we must not block them, since assistive technology works the same way.
- Turn off or edit the page's JavaScript with developer tools or an extension: remove the paste guard, stop the log, or send nothing. Browser extensions are not bound by the page's CSP. Missing or inconsistent logs are themselves a signal for reviewers, but nothing client-side can be trusted.
- Use a second monitor or another window while staying in fullscreen on one screen; window blur catches some of this, not all.

<!-- prettier-ignore-end -->
