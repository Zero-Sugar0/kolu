ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferredGmailAccountId" varchar(80);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferredOutlookAccountId" varchar(80);--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD COLUMN IF NOT EXISTS "approvedBy" varchar(16);--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD COLUMN IF NOT EXISTS "approvalMode" varchar(20);--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD COLUMN IF NOT EXISTS "approvalReason" text;
