ALTER TABLE "User" DROP COLUMN IF EXISTS "autoSendRecap";--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "recapApprovedBy" varchar(16);--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "recapApprovalMode" varchar(20);--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "recapApprovalReason" text;
