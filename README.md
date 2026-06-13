# Notion Clone

A self-hosted, collaborative Notion-style workspace for you and your friends —
one web codebase delivered as **Windows, macOS, Android, iOS, and web** apps.

- **Editor:** [BlockNote](https://www.blocknotejs.org) on a [Yjs](https://yjs.dev)
  CRDT — real-time co-editing with live cursors (toggleable).
- **Backend:** [Supabase](https://supabase.com) (Postgres + Auth + Storage +
  Realtime) with Row Level Security. Free tier covers a friend group.
- **Apps:** [Tauri 2](https://v2.tauri.app) desktop shells + [Capacitor
  8](https://capacitorjs.com) mobile shells that load the hosted web app; iPhone
  installs as a PWA.
- **Auth:** email/password, 6-digit email code, and Google/Microsoft sign-in
  (works in the native shells via system-browser + deep link).

> **Deploying for the first time? Read [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).**
> It's a step-by-step, no-experience-needed guide. Running cost for friends: **$0**.

## Features

Workspaces with invite links · nested page tree (create/rename/trash/restore) ·
block editor (headings, lists, to-dos, toggles, code, quotes, tables, images,
slash menu) · page emoji + cover image · live sync + presence avatars · Cmd-K
full-text search · dark mode · installable PWA.

## Repository layout

```
apps/web    The product — Next.js 16 app (App Router, TS, Tailwind, shadcn/ui)
desktop     Tauri 2 shell (Windows + macOS)
mobile      Capacitor 8 shells (android/ + ios/)
supabase    Versioned DB migrations + config
deploy      docker-compose for self-hosting the web app on a VPS
docs        DEPLOYMENT.md (setup guide) + ARCHITECTURE.md (how it works)
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how the realtime sync,
auth, and platform shells fit together.

## Local development

Prerequisites: Node 22+, Docker (for the local Supabase stack).

```bash
npm install

# 1. Start the local Supabase stack (Postgres, Auth, Storage, Realtime, Studio).
npm run db:start          # prints local URL + anon key; Studio at :54323

# 2. Apply the schema.
npm run db:reset          # replays supabase/migrations/ + seed

# 3. Configure the web app's env.
cp .env.example apps/web/.env.local
#   set NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY from `db:start`

# 4. Run the web app.
npm run dev               # http://localhost:3000
```

Useful scripts: `npm run lint`, `npm run typecheck`, `npm run build`,
`npm run db:types` (regenerate `apps/web/src/lib/database.types.ts`).

### Running the shells locally

```bash
# Desktop (needs the Rust toolchain; loads http://localhost:3000 in dev)
npm run tauri -w desktop dev

# Android (needs Android Studio / SDK)
cd mobile && npx cap run android
```

## Naming / trademark

"Notion Clone" and `com.notionclone.app` are placeholders. **Rename them** (one
find-and-replace) before any public/app-store release — "Notion" is a trademark.

## License

For personal, non-commercial use among friends. If you monetize, review the
hosting terms in `docs/DEPLOYMENT.md §9`.
