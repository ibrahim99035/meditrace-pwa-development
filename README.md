# MediTrace

MediTrace is a responsive, installable patient-care dashboard demo built with Next.js 15, React, TypeScript, and Tailwind CSS. It includes a searchable patient directory, patient detail pages, status and blood-type charts, QR labels, batch printing, and QR scanning with a manual ID fallback.

## Demo data and privacy

The app generates **250 deterministic, fictional patient records** from a seeded Faker dataset in `lib/data/patients.ts`. These records remain static in the bundle and are never written to Neon. Only records explicitly added through the new-patient form are stored in the connected database. No real patient information should be entered into this demo.

The service worker caches static assets only. Authenticated pages and API responses are never cached; offline navigation opens a public offline notice, and new patient creation requires a connection. QR scanning uses native ML Kit in a Capacitor APK or the browser camera with a ZXing fallback, plus photo and manual ID entry.

## Run locally

Requirements: Node.js 20.9 or newer and pnpm.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`. To run the production checks and server:

```bash
pnpm build
pnpm start
```

Database and authentication environment variables are required; see `.env.example`.

## Deploy to Vercel

Import this project or its GitHub repository in the Vercel dashboard and deploy with the detected Next.js defaults. Alternatively, with the Vercel CLI installed and authenticated:

```bash
pnpm dlx vercel --prod
```

## Database, authentication, and deployment

New patient records and Better Auth users use the connected Neon Postgres database. The 250 deterministic seed records remain in the application bundle and are never inserted into Neon. Add the values from `.env.example` to the project environment; use a random `BETTER_AUTH_SECRET` with at least 32 characters. `DATABASE_URL` is the pooled runtime connection and `DATABASE_URL_UNPOOLED` is for schema migrations.

Run the database migration, then create the development-only demo accounts:

```bash
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm seed:users
pnpm build
pnpm dlx vercel --prod
```

The demo accounts are displayed on `/login` only outside production. The seed script refuses to run with `NODE_ENV=production`. After changing Drizzle tables, generate a migration with `pnpm db:generate`, review the generated SQL, then apply it with `pnpm db:migrate`.

## APK camera setup

The repository contains a PWA manifest and service worker, but no Capacitor project, Android manifest, WebView host, Bubblewrap project, signing certificate, or Digital Asset Links file. The APK wrapper therefore cannot be confirmed from this source; a plain Android WebView wrapper is the most likely, but it may be an external TWA. The web scanner requests rear-camera access only after a tap, uses `BarcodeDetector` where available and ZXing otherwise, then falls back to a photo and manual patient/wristband ID. `Permissions-Policy` already allows `camera=(self)`.

- **Capacitor APK:** ML Kit scanning is selected when `Capacitor.isNativePlatform()` is true. Include `<uses-permission android:name="android.permission.CAMERA"/>` and `<uses-feature android:name="android.hardware.camera" android:required="false"/>` in the Android manifest, install/sync the ML Kit plugin in the Android project, and verify runtime camera permission handling.
- **Plain WebView:** the Android host must implement `WebChromeClient.onPermissionRequest`, request Android camera permission first, then grant only `PermissionRequest.RESOURCE_VIDEO_CAPTURE` for the approved request origin.
- **TWA (PWABuilder/Bubblewrap):** publish `/.well-known/assetlinks.json` for the exact package name and signing-certificate SHA-256 fingerprint, then verify the hosted file returns valid JSON. The app manifest uses `start_url: "/"` and `scope: "/"`; keep the Bubblewrap start URL and scope inside that origin and scope.

The service worker does not cache authenticated pages or API responses; when offline it shows a public offline notice, and sign-out clears its MediTrace caches. New patient creation is online-only. This avoids showing cached protected responses after a user signs out.

The manifest and service worker are included in the app. Configure the listed environment variables before building or deploying.
