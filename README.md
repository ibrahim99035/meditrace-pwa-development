# MediTrace

MediTrace is a responsive, installable patient-care dashboard demo built with Next.js 15, React, TypeScript, and Tailwind CSS. It includes a searchable patient directory, patient detail pages, status and blood-type charts, QR labels, batch printing, QR scanning, medication verification with allergy cross-reactivity checks, offline support, and an audit log.

## Demo data and privacy

The app bundles **250 deterministic, fictional patient records** generated once and committed as `lib/data/seed-full.json` (server) and `lib/data/seed-offline.json` (client). Faker is only used at build time to regenerate the snapshot (`pnpm prebuild`) and is not shipped to the browser.

Only records explicitly added through the new-patient form are stored in the connected Neon database. No real patient information should be entered into this demo.

## Security (read first)

- `BETTER_AUTH_SECRET` is required and rotates all sessions when changed.
- Demo `@meditrace.test` accounts were removed from production. Bootstrap a real admin first (`MEDITRACE_ADMIN_EMAIL`), then revoke demo users.
- `MEDITRACE_ALLOW_SEED=1`, `MEDITRACE_SEED_DB_HOST`, and (for production runs) `MEDITRACE_CONFIRM_PRODUCTION=1` are required to run any seed script. Scripts refuse to run against the wrong database host.
- `CRON_SECRET` protects `/api/cron/purge`.
- `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` must be set for the installed APK to pass asset-link verification.

## Run locally

Requirements: Node.js 20.9 or newer and pnpm.

```bash
pnpm install --frozen-lockfile
pnpm prebuild          # regenerates the seed snapshot (committed)
pnpm dev
```

Open `http://localhost:3000`.

```bash
pnpm build
pnpm start
```

Database and authentication environment variables are required; see `.env.example`.

## Database, authentication, and deployment

New patient records and Better Auth users use the connected Neon Postgres database. The seed records remain committed JSON and are never inserted into Neon unless explicitly migrated.

Run the database migration, then create the development-only demo accounts:

```bash
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm seed:users        # MEDITRACE_ALLOW_SEED=1 required
pnpm build
```

The demo accounts are created with generated passwords printed once. Do not commit them.

### Production bootstrap order (mandatory)

1. Create a real admin account and verify you can sign in:

   ```bash
   MEDITRACE_ALLOW_SEED=1 \
   MEDITRACE_SEED_DB_HOST=<your-pooler-host> \
   MEDITRACE_ADMIN_EMAIL=you@example.com \
   pnpm bootstrap:admin
   ```

2. Delete the old `@meditrace.test` demo users and rotate `BETTER_AUTH_SECRET` in Vercel (ends all existing sessions):

   ```bash
   MEDITRACE_ALLOW_SEED=1 \
   MEDITRACE_SEED_DB_HOST=<your-pooler-host> \
   MEDITRACE_CONFIRM_PRODUCTION=1 \
   pnpm revoke:demo-users --confirm
   ```

   Scripts abort if the deletion would leave zero admin accounts.

3. After rotating the secret, sign in as the new admin and redeploy.

## Scripts

- `pnpm dev` — Next dev server
- `pnpm build` — runs `prebuild` then `next build`
- `pnpm prebuild` — regenerates `lib/data/seed-full.json` and `seed-offline.json`
- `pnpm generate:icons` — generates PNG/maskable icons from `public/icon.svg` (requires Sharp)
- `pnpm db:generate` / `pnpm db:migrate` — Drizzle migrations
- `pnpm seed:users` — create/update demo accounts (development only)
- `pnpm bootstrap:admin` — create/promote a real admin
- `pnpm revoke:demo-users --confirm` — delete `@meditrace.test` accounts (dry-run by default)
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint
- `pnpm test` — Vitest

## APK camera setup

There is no native Android project in this repository; the installable PWA is the primary client. For an APK wrapper:

- **Capacitor:** install/sync `@capacitor/core` and `@capacitor-mlkit/barcode-scanning`, add `capacitor.config.ts`, include `<uses-permission android:name="android.permission.CAMERA"/>` and `<uses-feature android:name="android.hardware.camera" android:required="false"/>`, and handle runtime camera permission. See `docs/android-camera.md`.
- **Plain WebView:** the Android host must implement `WebChromeClient.onPermissionRequest`, request Android camera permission first, then grant only `PermissionRequest.RESOURCE_VIDEO_CAPTURE` for the approved request origin.
- **TWA (PWABuilder/Bubblewrap):** publish `/.well-known/assetlinks.json` for the exact package name and signing-certificate SHA-256 fingerprint, then verify the hosted file returns valid JSON without a login redirect. The app manifest uses `start_url: "/"` and `scope: "/"`; keep Bubblewrap start URL and scope inside that origin and scope.

Set `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` before building so `assetlinks.json` returns valid statements.

## Offline

The service worker (Serwist) precaches build assets and serves `/offline` as a document fallback. Authenticated pages and API responses use NetworkOnly and are never cached. Sign-out clears private caches. The offline page shows only fictional seed records from `seed-offline.json`.

## Tests and acceptance

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Manual device checklist: install the PWA, cold-start offline after one online load, scan a wristband in the APK, and run all three demo scenarios (correct match, wrong patient, Penicillin vs Amoxicillin).

Acceptance: `pnpm build`, `pnpm typecheck` and `pnpm test` pass; Lighthouse reports the PWA as installable; `/.well-known/assetlinks.json` returns valid JSON without a login redirect.

## Deploy to Vercel

Import this project or its GitHub repository in the Vercel dashboard and deploy with the detected Next.js defaults. Add the values from `.env.example` to the project environment.

Alternatively, with the Vercel CLI installed and authenticated:

```bash
pnpm dlx vercel --prod
```
