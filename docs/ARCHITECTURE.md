# Architecture

## One codebase, four platforms

There is a single web app (`apps/web`, Next.js). The "native apps" are thin
shells that load the hosted web app:

- **`desktop/`** — Tauri 2 window pointed at the hosted URL (Windows + macOS).
- **`mobile/`** — Capacitor 8 WebView pointed at the hosted URL (Android + iOS).
- **PWA** — the web app is installable directly (iPhone "Add to Home Screen").

So feature work happens once, in `apps/web`. The shells only add native glue
(system-browser OAuth + deep links) and packaging.

## Backend

[Supabase](https://supabase.com): Postgres + Auth + Storage + Realtime. The app
talks to it with the standard `@supabase/supabase-js` client and **Row Level
Security** enforces all access rules in the database, so there is no custom
server. Schema lives in versioned migrations (`supabase/migrations/`) so the same
setup replays on Supabase Cloud or self-hosted Supabase.

Key tables: `profiles`, `workspaces`, `workspace_members`, `invites`, `pages`
(tree via `parent_id` + fractional `position`; document stored as
`ydoc_state`; `text_content` + a generated `fts` column for search). Membership
and the Yjs save path go through `SECURITY DEFINER` RPCs (`accept_invite`,
`save_ydoc`, `archive_page`, `restore_page`, `search_pages`).

## Collaborative editing (the interesting part)

The editor is [BlockNote](https://www.blocknotejs.org) bound to a
[Yjs](https://yjs.dev) document — a CRDT. This was chosen from day one because
real-time collaboration is very hard to retrofit. Each page is one `Y.Doc`.

Transport is a custom provider, `apps/web/src/lib/yjs/supabase-yjs-provider.ts`,
that runs the Yjs sync protocol over **Supabase Realtime broadcast** on a private
per-page channel (`page:{pageId}`). It does:

- **Initial load** — fetch the stored `ydoc_state` (base64) and apply it, so the
  editor renders real content before any network sync.
- **Live updates** — on a local edit, broadcast the Yjs update; apply remote
  updates with the provider as the origin so they don't echo.
- **Handshake on (re)connect** — exchange Yjs **state vectors** (step 1→2→3) so
  late joiners and reconnecting peers converge, including edits made while
  offline. Updates are idempotent, so over-delivery is harmless.
- **Chunking** — Realtime caps a message at 256 KB; updates are split into 100 KB
  chunks and reassembled (base64 inflates ~33%).
- **Awareness / presence** — live cursors via Yjs awareness (throttled ~100 ms);
  a separate Realtime *presence* track powers the avatar stack. The **live-cursor
  toggle** gates cursors/awareness only — document sync is always on.
- **Persistence** — the editing client debounces (2.5 s, max 10 s) and calls the
  `save_ydoc` RPC, which does a **compare-and-swap on `ydoc_version`**. On
  conflict it refetches the version and retries; because all clients converge to
  the same CRDT state, this never clobbers. Plain text is extracted from the doc
  for search at save time.

Server-authoritative sidebar updates use a second channel (`workspace:{id}`): a
Postgres trigger broadcasts a `tree-changed` event on any page-tree change, and
clients refetch — no client-side fan-out.

### Known trade-offs (acceptable at friends-scale)

- Broadcast has no strict ordering/delivery guarantee — fine because CRDT updates
  are commutative/idempotent and the state-vector handshake repairs gaps on
  reconnect/focus.
- If an editor hard-crashes within the debounce window, the last couple seconds
  of edits may not have persisted (other connected clients still have them in
  memory). A `pagehide` flush mitigates the common cases.
- A kicked member keeps their Realtime channel authorization until they
  disconnect or their JWT refreshes (Realtime caches policy per connection).

## Auth

Email/password and a 6-digit email **code** (`signInWithOtp` + `verifyOtp`) work
everywhere, including inside the desktop/mobile WebViews where clicking a magic
link would land in the wrong context.

Google/Microsoft OAuth: on web it's the normal PKCE redirect. Inside the shells,
embedded WebViews are blocked by Google, so `lib/auth/native-oauth.ts` opens the
authorize URL in the **system browser**, and a hosted bounce page deep-links
`notionclone://auth-callback?code=...` back into the app, where the PKCE code is
exchanged (the verifier lives in the app's storage). The shells register that URL
scheme (Tauri deep-link plugin; Android intent-filter; iOS `CFBundleURLTypes`).

## Repo layout

```
apps/web      Next.js app (the whole product)
desktop       Tauri 2 shell  → loads the hosted URL
mobile        Capacitor 8 shells (android/ + ios/) → load the hosted URL
supabase      versioned migrations + config
deploy        docker-compose for the VPS self-host path
.github       CI (lint/typecheck/build) + Release (installers → GitHub Release)
docs          this file + DEPLOYMENT.md
```
