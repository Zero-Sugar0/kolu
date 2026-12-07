ALTER TABLE "User" ADD COLUMN "checkInFrequency" varchar(20) DEFAULT 'every-4-hours' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "digestFrequency" varchar(20) DEFAULT 'daily' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "onboardedAt" timestamp with time zone;