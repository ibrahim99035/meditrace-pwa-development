CREATE TABLE IF NOT EXISTS "meditrace_audit_log" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "meditrace_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"drug_name" text NOT NULL,
	"generic_name" text DEFAULT '' NOT NULL,
	"drug_class" text DEFAULT 'Unspecified' NOT NULL,
	"dose" text NOT NULL,
	"route" text DEFAULT 'PO' NOT NULL,
	"frequency" text NOT NULL,
	"scheduled_time" timestamp with time zone NOT NULL,
	"prescriber" text DEFAULT 'Care team' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "meditrace_verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"patient_id" text NOT NULL,
	"scanned_wristband" text,
	"order_id" text NOT NULL,
	"result" text NOT NULL,
	"alert_codes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"override_reason" text,
	"rights" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "meditrace_orders" ADD CONSTRAINT "meditrace_orders_patient_id_meditrace_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."meditrace_patients"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_audit_log_created_at_idx" ON "meditrace_audit_log" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_audit_log_user_idx" ON "meditrace_audit_log" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_orders_patient_idx" ON "meditrace_orders" USING btree ("patient_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_orders_status_idx" ON "meditrace_orders" USING btree ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_verifications_created_at_idx" ON "meditrace_verifications" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_verifications_user_idx" ON "meditrace_verifications" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "meditrace_verifications_patient_idx" ON "meditrace_verifications" USING btree ("patient_id");
--> statement-breakpoint
DO $$ BEGIN
	CREATE UNIQUE INDEX IF NOT EXISTS "meditrace_patients_wristband_normalized_key" ON "meditrace_patients" USING btree (lower(btrim("wristband_id"))) WHERE "meditrace_patients"."wristband_id" is not null;
EXCEPTION WHEN unique_violation THEN
	RAISE NOTICE 'Skipped unique wristband index: duplicate wristband_id values already exist.';
END $$;
