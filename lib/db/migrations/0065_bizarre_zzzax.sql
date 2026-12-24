ALTER TABLE "MissionApproval" ADD COLUMN "reason" text;--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD COLUMN "expiresAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD COLUMN "remindedAt" timestamp with time zone;