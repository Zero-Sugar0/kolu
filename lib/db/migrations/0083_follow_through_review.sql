ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferredMailApp" varchar(16) DEFAULT 'gmail' NOT NULL;--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD COLUMN IF NOT EXISTS "sendingAt" timestamp with time zone;
