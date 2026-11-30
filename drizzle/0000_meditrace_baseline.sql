CREATE TABLE IF NOT EXISTS public."user" (
  "id" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  "image" text,
  "role" text NOT NULL DEFAULT 'nurse',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.session (
  id text PRIMARY KEY NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.account (
  id text PRIMARY KEY NOT NULL,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.verification (
  id text PRIMARY KEY NOT NULL,
  identifier text NOT NULL,
  value text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS public.meditrace_patient_number_seq START WITH 251;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.meditrace_patients (
  id text PRIMARY KEY NOT NULL,
  wristband_id text,
  patient_number integer NOT NULL UNIQUE DEFAULT nextval('public.meditrace_patient_number_seq'::regclass),
  payload jsonb NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS meditrace_patients_created_at_idx ON public.meditrace_patients (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS meditrace_patients_wristband_idx ON public.meditrace_patients (wristband_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.meditrace_rate_limits (
  key text PRIMARY KEY NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0
);
