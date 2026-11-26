# MediTrace

MediTrace is a responsive, installable patient-care dashboard demo built with Next.js 15, React, TypeScript, and Tailwind CSS. It includes a searchable patient directory, patient detail pages, status and blood-type charts, QR labels, batch printing, and QR scanning with a manual ID fallback.

## Demo data and privacy

The app generates **250 deterministic, fictional patient records** from a seeded Faker dataset in `lib/data/patients.ts`. No supplied patient records are used. There is no database, authentication, or external service connection, and no real patient information should be entered into this demo. Change the default record count in `createPatients` if you want a different dataset size.

The service worker caches the app shell and same-origin pages as they are visited, so those pages can be reopened offline after a successful online visit. QR scanning uses the device camera when supported and permitted; patient ID entry remains available as a fallback.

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

No environment variables are required.

## Deploy to Vercel

Import this project or its GitHub repository in the Vercel dashboard and deploy with the detected Next.js defaults. Alternatively, with the Vercel CLI installed and authenticated:

```bash
pnpm dlx vercel --prod
```

The manifest and service worker are included in the app. No database provisioning or environment-variable setup is needed for this demo.
