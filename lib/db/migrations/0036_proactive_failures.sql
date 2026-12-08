ALTER TABLE "User" ADD COLUMN "proactiveFailedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "proactiveFailures" integer DEFAULT 0 NOT NULL;