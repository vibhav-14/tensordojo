# Contest integrity (phase D2)

<!-- prettier-ignore-start -->

What the contest view does to make cheating harder, and what it cannot do. It implements layers 1 and 3 of [the plan](plan-tensor-competes.md#4-anti-cheat-layered-honest-about-limits). The public claim is that rated contests are **monitored and reviewed**, never that they are uncheatable. The moderators' review view comes in phase D3; until then the pages say only that an attempt *may* be reviewed.

## The locked editor (every running contest)

The solve view (`/compete/:slug/:label`) locks its editor while the contest runs ([`locked.ts`](../apps/web/components/editor/locked.ts)). Practice pages share the component but never turn the lock on.

- **Paste** works only for text recently copied or cut in this contest's editor. The last 25 copies count, because a clipboard history (Win+V) brings back older ones. Their hashes, never the text, are kept in `localStorage` per contest and account, so a copy also works in another problem, in another tab and after a reload. Line endings are normalised (`\r\n` and `\r` become `\n`) before comparing. A middle click on Linux may paste the editor's own selection. Anything else is refused with a short note.
- **Drag-and-drop** of text or files into the editor is refused, and so are the browser's own insertions that skip the paste event, such as Ctrl+Y (yank) on macOS. There is no file import or upload anywhere in the contest view.
- **Autocomplete** offers the language's reserved words and the identifiers already in the buffer, nothing else: the `override` option replaces the language's own sources, including Python's builtins and snippets. It opens on Ctrl+Space only, with nothing selected and no fuzzy matches, so Enter never changes code unless the user picked an entry.
- **Drafts** are kept per contest, problem and account (`tensordojo:contest-code:<contest>:<label>:<account>`), apart from the practice draft, and never start from it: the practice page accepts pastes. Two entrants sharing a computer never see each other's code. A session that expires leaves the code on screen.
- Spellcheck, autocorrect and autocapitalise stay off.
- Keyboard editing, undo and redo, selection and search work as on practice pages. So does the way out with the keyboard, except that a monitored editor documents Control+M (Shift+Option+M on macOS), then Tab, because Escape leaves fullscreen.

## Focus and fullscreen log (rated contests only)

The guiding rule is that a false entry can harm an honest person. What is ambiguous is recorded neutrally or not at all.

A registered entrant of a running rated contest first sees a notice that lists everything recorded. "Enter fullscreen and start" requests fullscreen, and in Chromium also asks for Escape to be passed to the page (Keyboard Lock). Chromium may ask the contestant about that; monitoring starts after the answer, or after 10 s without one, so that answering is not logged as a lost focus. A browser without fullscreen (iPhone) or one that refuses continues anyway, and that is logged.

[`IntegrityProvider`](../apps/web/components/contests/integrity.tsx) lives in the contest's layout, so moving between problems and the scoreboard keeps one session. A problem that fails to load shows its error inside that layout and does not end the session. The session belongs to the account that started it: when another account signs in, it ends, and that person gets the notice. It logs these, and nothing else:

| Type | When | Extra |
|---|---|---|
| `fullscreen_enter`, `fullscreen_exit` | Fullscreen changed | |
| `fullscreen_unavailable` | Started without fullscreen | `reason`: `unsupported` or `refused` |
| `visibility_hidden`, `visibility_visible` | The tab was hidden, and came back. Coming back to the page with the Back button after `page_left` is also `visibility_visible` | `awayMs` on return |
| `window_blur`, `window_focus` | The window lost focus, and got it back. The address bar, find bar, password managers and system messages do this too | `awayMs` on return |
| `paste_blocked` | An outside paste was refused | `chars`: its length, never the text. `fromProblem`: it is part of the text of one of the contest's problems |
| `drop_blocked` | An outside drop was refused | `files`: how many, 0 for text. `fromProblem`, as above |
| `page_left` | The page was reloaded, closed or left for another site | |
| `contest_left` | The contest's pages were left for another page of this site, such as a practice problem | |
| `capped` | Written by the API: later events were not kept | |

Refused but not logged: dragging one's own selection, a paste without text, and a browser insertion that may be one's own text. The same paste refused again within a second (a held key) is one entry.

Leaving fullscreen shows a banner with a way back. It turns stronger from the third exit only if the tab was hidden too, since exits alone may just be Escape. It never blocks the editor. Monitoring stops 3 s before the contest ends, after a last send, because the API refuses events after the end. The end is read when monitoring starts: if a running contest is ever extended, entrants must reload the page, and reviewers must not hold a log that stops at the old end against anyone.

Unrated contests get the locked editor and nothing else: no notice, no fullscreen, no log. The API refuses events for them.

### Storage

- `POST /api/contests/:slug/integrity-events` takes up to 50 events. `meta` has a strict schema per type, so no free text can reach the log. It needs a signed-in, registered entrant, a running rated contest and a JSON body; it is rate-limited per user.
- Each batch names the account it is about. The API refuses it when another account's session sends it, so a tab left open by one entrant cannot write into the log of the next.
- An event is identified by its page session and sequence number. A unique index stores a batch sent twice (after a lost response) once.
- `occurred_at` is the time that counts: the server's receipt time minus how long the client held the event (`sentAt - clientTs`). A wrong client clock cancels out, and events queued during an outage keep their own times. It never leaves the span from the contest's start to the receipt. `server_ts` and `client_ts` are kept for context. All of this comes from the client, so it is evidence, not proof.
- One entrant's log holds 2,000 events per contest, then one `capped` marker. Events sent again do not count.
- The client batches and sends every 10 s, and with `fetch(..., { keepalive: true })` when the tab is hidden or the page goes away. A batch is sent again after a network failure, 429 or a server error. It stays a CORS JSON request (not `sendBeacon`), so another site cannot write to someone's log.
- There is no read route, not even for one's own events. `listIntegrityEvents` in [`integrity.ts`](../apps/api/src/contests/integrity.ts) is the query for the moderators' review view in D3.
- The record is kept with the contest and deleted with it or with the account. The screen and camera are never recorded.

## Practice runs in the browser, contests on the judge

A practice problem gives its tests and reference solution to the browser, so the API hands them out only for a problem in no unfinished contest, and a seed refuses a contest whose problems were already open ([`contest-sync.ts`](../apps/api/src/content/contest-sync.ts)).

The two run different versions: Pyodide has Python 3.14 and NumPy 2.4, the judge's image Python 3.12 and NumPy 2.5. Code that uses syntax newer than 3.12 works in practice and is a compile error in a contest. Align them when either is next upgraded.

Pasted code must not be able to act as the signed-in learner. The worker that runs it is served with its own policy (`pythonWorkerCsp` in [`csp.ts`](../apps/web/lib/csp.ts)): it can load Python's files and connect to nothing else, not even our API. The policy names the site's own address. In `next dev` that is the request's `Host`; in a build it is `SITE_URL`, so a built site opened at any other address (a preview URL, `www`) cannot start Python. Both come from [`hosting.ts`](../apps/web/lib/hosting.ts), which a build writes to the `_headers` file Cloudflare reads; another host must send the same header for `/python/python.worker.js`.

## Content-Security-Policy

[`hosting.ts`](../apps/web/lib/hosting.ts) sends this for `/compete/:slug/:label` only ([`csp.ts`](../apps/web/lib/csp.ts)), through `next.config.ts` in `next dev` and the `_headers` file in a build:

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

The API origin comes from `NEXT_PUBLIC_API_URL` when the config loads, so it is fixed at build time like the client's own API URL. An empty value means the API answers on the site's own address.

A header applies to the document it arrived with, and a client-side navigation keeps the old document. So the solve view reloads itself once when it was reached by a client-side navigation from a page without the policy (it checks the navigation entry's URL). The other way round, the policy stays with the document when someone goes on to a practice page; nothing there needs a source it forbids (Python runs in a worker, which has a policy of its own). After that, moving between the contest's problems and its page stays in the same document, policy and fullscreen included.

With `'unsafe-inline'` scripts this policy limits where code and data come from and go to; it is not a defence against injected inline scripts. Nonces would let `script-src` drop `'unsafe-inline'`; that needs a proxy (middleware) to mint one per request and is left for later.

## What a determined contestant can still do

Said plainly, so nobody overstates these measures:

- Use a second device (a phone, another computer) and type what it shows. Nothing in a browser can see that. Layers 2 and 4 (edit replay, similarity and AI fingerprints) and human review are the answer, not this phase.
- Type code from anywhere by hand, or use an OS-level tool that types keystrokes (an autotyper, some dictation or accessibility software, a mobile keyboard's clipboard suggestions). These arrive as ordinary input, and we must not block them, since assistive technology works the same way.
- Turn off or edit the page's JavaScript with developer tools or an extension: remove the paste guard, stop the log, or send nothing. Browser extensions are not bound by the page's CSP. Missing or inconsistent logs are themselves a signal for reviewers, but nothing client-side can be trusted.
- Use a second monitor or another window while staying in fullscreen on one screen; window blur catches some of this, not all.

<!-- prettier-ignore-end -->
