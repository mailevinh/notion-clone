# Deployment Guide

This is the step-by-step "how and where do I deploy this" guide. It assumes **no
prior deployment experience**. Follow it top to bottom the first time.

Total cost to run for you and your friends: **$0** (with the free tiers below).
The only thing that ever costs money is putting the iPhone/Android apps in the
official App Store / Play Store later — and that's optional (see §6).

---

## 0. How the pieces fit together

```
        Your friends' devices
   ┌───────────┬───────────┬───────────┬───────────┐
   │  Windows  │   macOS   │  Android  │  iPhone   │   (+ any web browser)
   │  (Tauri)  │  (Tauri)  │(Capacitor)│  (PWA)    │
   └─────┬─────┴─────┬─────┴─────┬─────┴─────┬─────┘
         └───────────┴────┬──────┴───────────┘
                          ▼
            The web app  (hosted on Vercel)        ← you deploy this
                          ▼
            Supabase  (database, login, files, realtime)   ← and set this up
```

The desktop and mobile "apps" are thin wrappers that just open your hosted
website. So there are really only **two things to deploy**:

1. **Supabase** — your database, user accounts, file storage, and live sync.
2. **The web app** — hosted on Vercel.

Everything else (Windows/Mac/Android installers) is built automatically by
GitHub and downloaded by your friends. iPhone uses the website as an installable
app (no build needed).

**Glossary** (terms used below):
- **Supabase** — a hosted backend: a Postgres database + login system + file
  storage + realtime, all in one. The free tier is plenty for friends.
- **Vercel** — a hosting service that runs Next.js web apps. "Hobby" tier is free
  for non-commercial use.
- **Environment variable** — a setting (like a URL or key) you give the app at
  runtime instead of hard-coding it.
- **Migration** — a `.sql` file that sets up database tables. Ours live in
  `supabase/migrations/` and run in order.

---

## 1. Set up Supabase (the backend)

1. Create a free account at <https://supabase.com> and click **New project**.
   - Pick a name, a strong **database password** (save it somewhere), and a
     region close to you and your friends.
   - Wait ~2 minutes for it to provision.

2. Install the Supabase CLI on your computer and link it to the project. From the
   repo root:
   ```bash
   npm install            # installs the supabase CLI (it's a dev dependency)
   npx supabase login     # opens a browser to authorize
   npx supabase link --project-ref <YOUR-PROJECT-REF>
   ```
   Your **project ref** is in the Supabase dashboard URL and under
   *Project Settings → General*.

3. Push the database schema (creates all tables, security rules, functions,
   storage buckets):
   ```bash
   npx supabase db push
   ```
   This replays everything in `supabase/migrations/`. You can re-run it safely;
   it only applies new migrations.

4. Configure authentication in the dashboard under **Authentication**:
   - **Sign In / Providers → Email**: make sure **Email** is enabled. (Password +
     email code login work out of the box.)
   - **URL Configuration**:
     - **Site URL**: your production web URL (you'll get this in §2; for now you
       can use `http://localhost:3000` and update it after).
     - **Redirect URLs** — add all of these:
       ```
       http://localhost:3000/**
       https://YOUR-APP.vercel.app/**
       ```
   - **Email Templates → Magic Link**: edit the template and make sure it
     includes the 6-digit code token, so the code works inside the desktop/mobile
     apps (where clicking a link can't complete login). Add this line if missing:
     ```
     Your login code is: {{ .Token }}
     ```

5. Get your project's API keys from **Project Settings → API**:
   - **Project URL** → this is `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key (may be labeled "publishable") → this is
     `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   You'll paste these into Vercel in §2.

> **Free-tier notes.** 500 MB database, 1 GB file storage, 200 concurrent
> realtime connections, 2M realtime messages/month — all fine for a friend group.
> One catch: a free project **pauses after ~1 week of inactivity**. Just opening
> the app wakes it; if that's annoying, set a weekly cron ping or upgrade later.

### Google & Microsoft sign-in (optional but already wired up)

The app has "Continue with Google" and "Continue with Microsoft" buttons. To make
them work:

**Google:**
1. <https://console.cloud.google.com> → create/select a project →
   **APIs & Services → OAuth consent screen** → External → fill basics (only the
   default email/profile scopes, so no Google review is needed).
2. **Credentials → Create Credentials → OAuth client ID → Web application**.
3. Under **Authorized redirect URIs** add:
   `https://<your-project-ref>.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client secret** into Supabase →
   **Authentication → Providers → Google** and enable it.

**Microsoft:**
1. <https://entra.microsoft.com> → **App registrations → New registration**.
2. **Supported account types**: choose *Accounts in any organizational directory
   and personal Microsoft accounts* (so friends' outlook.com accounts work).
3. **Redirect URI** (type *Web*):
   `https://<your-project-ref>.supabase.co/auth/v1/callback`
4. **Certificates & secrets → New client secret** (note the expiry — max 24
   months; set a calendar reminder to rotate).
5. In Supabase → **Authentication → Providers → Azure**, paste the
   **Application (client) ID** and **secret**, set **Azure Tenant** to `common`,
   and enable it.

---

## 2. Deploy the web app to Vercel

1. Push this repository to GitHub (if it isn't already).
2. Go to <https://vercel.com>, sign in with GitHub, click **Add New → Project**,
   and import the repo.
3. **Important — set the Root Directory** to `apps/web`.
   (Project Settings → General → Root Directory → `apps/web`.) Vercel will
   auto-detect Next.js.
4. Add **Environment Variables** (Project Settings → Environment Variables):

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Supabase Project URL (from §1.5) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your Supabase anon key (from §1.5) |
   | `NEXT_PUBLIC_APP_URL` | your final Vercel URL, e.g. `https://YOUR-APP.vercel.app` |

5. Click **Deploy**. After ~1 minute you get a URL like
   `https://your-app.vercel.app`.
6. Go back to **Supabase → Authentication → URL Configuration** and set the
   **Site URL** and **Redirect URLs** to this real URL (replace the
   `YOUR-APP.vercel.app` placeholder).
7. Open the URL, sign up, create a workspace — you're live on the web. 🎉

> **License note.** Vercel's free **Hobby** plan is for **personal /
> non-commercial use** (donations are fine). Since this is a non-profit app for
> friends, you're within the rules. If you ever monetize, switch to Vercel Pro
> (~$20/mo) or self-host on a VPS (§8).

---

## 3. One-time setup for the desktop & mobile builds

The Windows/Mac/Android apps are built by GitHub Actions (`.github/workflows/
release.yml`) and need a few things configured once.

### a) Point the wrappers at your real URL

Replace the `YOUR-APP.vercel.app` placeholder with your actual Vercel URL in:
- `desktop/src-tauri/tauri.conf.json` → `build.frontendDist`
- `desktop/src-tauri/capabilities/default.json` → `remote.urls`
- `mobile/capacitor.config.ts` → `server.url`

Commit and push these changes.

### b) Generate an Android signing key

Android apps must be signed, and **every future update must use the same key**,
so generate it once and keep it forever:

```bash
keytool -genkeypair -v -keystore release.keystore \
  -alias notionclone -keyalg RSA -keysize 2048 -validity 10950
```

It asks for a keystore password and a key password (you can use the same value).
Keep `release.keystore` and the passwords somewhere safe and **out of git** (it's
already git-ignored). Then base64-encode it for GitHub:

```bash
base64 -w0 release.keystore   # Linux
# base64 -i release.keystore  # macOS
```

### c) Add GitHub repository secrets

In your GitHub repo: **Settings → Secrets and variables → Actions → New
repository secret**. Add:

| Secret | Value |
|--------|-------|
| `ANDROID_KEYSTORE_BASE64` | the base64 string from step (b) |
| `ANDROID_KEYSTORE_PASSWORD` | the keystore password |
| `ANDROID_KEY_ALIAS` | `notionclone` |
| `ANDROID_KEY_PASSWORD` | the key password |

(The desktop apps ship unsigned for now — no secrets needed. `GITHUB_TOKEN` is
provided automatically.)

---

## 4. Cut a release (build the installers)

```bash
git tag v0.1.0
git push origin v0.1.0
```

Pushing a `v*` tag triggers the **Release** workflow. In a few minutes, your
repo's **Releases** page will have a published release with:

- `Notion Clone_0.1.0_x64-setup.exe` / `.msi` — Windows
- `Notion Clone_0.1.0_aarch64.dmg` and `_x64.dmg` — macOS (Apple Silicon + Intel)
- `notion-clone-v0.1.0.apk` — Android

If a build fails, open the **Actions** tab, click the run, read the failing job's
log, fix it, delete the tag (`git push --delete origin v0.1.0`) and re-tag.

---

## 5. How your friends install it

Send friends the **Releases** page link (or the website link for iPhone).

**Windows**
1. Download the `.exe` (or `.msi`) and run it.
2. Windows SmartScreen may warn "Windows protected your PC" because the app isn't
   code-signed. Click **More info → Run anyway**. (This is expected for a free
   hobby app.)

**macOS**
1. Download and open the `.dmg`, drag the app to Applications.
2. First launch is blocked because it's unsigned. **Right-click the app → Open →
   Open**, or go to **System Settings → Privacy & Security → Open Anyway**.
3. If macOS still refuses, run once in Terminal:
   `xattr -cr "/Applications/Notion Clone.app"`

**Android**
1. Download the `.apk` on the phone.
2. The browser will ask to allow installing unknown apps — allow it for your
   browser, then tap the APK to install.

**iPhone / iPad (free, no App Store)**
1. Open your website URL in **Safari**.
2. Tap the **Share** button → **Add to Home Screen**.
3. It installs like an app, full-screen, with the icon. Updates automatically
   when you deploy.

---

## 6. Later: official App Stores (optional, costs money)

You don't need any of this for friends. Do it only if you want store presence or
to monetize.

**iOS — Apple App Store / TestFlight** (`$99/year`)
- Enroll in the Apple Developer Program.
- Open `mobile/ios/App` in Xcode (on a Mac), set your signing Team, bump the
  version, and archive.
- TestFlight distributes to up to 100 friends without full App Store review.
- **Before submitting:** switch `mobile/capacitor.config.ts` from a remote
  `server.url` to a **bundled web build** (run the web build, copy it into
  `mobile/www`, drop `server.url`). Apple often rejects apps that are just a
  remote website. Also **rename the app** away from "Notion Clone" (trademark).

**Android — Google Play** (`$25` one-time)
- Create a Play Console account, build an **AAB** instead of an APK
  (`./gradlew bundleRelease`), and enroll in Play App Signing.

**Removing the "unverified app" warnings** (optional)
- Windows: buy a code-signing certificate (~$100–400/yr) and sign in CI.
- macOS: an Apple Developer ID certificate + notarization removes the Gatekeeper
  warning.

---

## 7. Updating the app later

- **Web / iPhone PWA:** just `git push` — Vercel redeploys, everyone gets it on
  next load. No reinstall.
- **Desktop / Android:** the wrappers only load your website, so most changes
  need **no new installer**. Cut a new release only when you change the wrapper
  itself (icon, name, deep-link config, native plugins). Android updates **must**
  use the same keystore from §3b.

---

## 8. Alternative: self-host on your own VPS (full ownership)

This app was built so you can move off Vercel/Supabase Cloud whenever you want —
nothing here is locked to a proprietary service.

1. Rent a small VPS (Hetzner/DigitalOcean, ~$5–10/mo). Install Docker.
2. **Database/auth/storage:** either keep using Supabase Cloud, or run
   [self-hosted Supabase](https://supabase.com/docs/guides/self-hosting/docker)
   on the VPS and apply the same migrations:
   ```bash
   npx supabase db push   # against your self-hosted database URL
   ```
   For OAuth on self-hosted Supabase, set `GOTRUE_EXTERNAL_GOOGLE_*` /
   `GOTRUE_EXTERNAL_AZURE_*` env vars with the same client IDs/secrets (and add
   the new callback URL in the Google/Microsoft consoles).
3. **Move existing data** (only if migrating off Supabase Cloud):
   ```bash
   pg_dump --data-only --schema=public "<cloud-db-url>" > data.sql
   psql "<self-hosted-db-url>" < data.sql
   ```
   Storage files: copy them with the Supabase CLI / S3 tooling. Because the app
   stores file **paths** (not full URLs) in the database, the rows stay valid.
4. **Run the web app** with the included Docker setup:
   ```bash
   cd deploy
   NEXT_PUBLIC_SUPABASE_URL=https://your-supabase \
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key \
   NEXT_PUBLIC_APP_URL=https://notes.example.com \
   docker compose -f docker-compose.selfhost.yml up -d --build
   ```
5. Put **Caddy** (or Traefik/nginx) in front for automatic HTTPS, pointing your
   domain at port 3000.
6. Update `NEXT_PUBLIC_APP_URL`, the Supabase redirect URLs, and the wrapper
   configs (§3a) to the new domain, then cut a new release so the apps point at
   it.

---

## 9. Cost summary

| | Now (friends, non-profit) | If you monetize / scale |
|---|---|---|
| Web hosting | Vercel Hobby — **$0** (non-commercial) | Vercel Pro ~$20/mo **or** VPS ~$6/mo |
| Backend | Supabase Free — **$0** | Supabase Pro ~$25/mo **or** self-host |
| Desktop/Android builds | GitHub Actions — **$0** (public repo) | same |
| iPhone | PWA (Add to Home Screen) — **$0** | Apple Developer $99/yr (App Store) |
| Android store | sideload APK — **$0** | Google Play $25 once |
| Code-signing (no warnings) | skip it — **$0** | Win cert ~$100–400/yr; Apple incl. above |

**The moment you earn money from it**, Vercel Hobby's non-commercial terms no
longer apply — move to Vercel Pro or the VPS path (§8) before that point.
