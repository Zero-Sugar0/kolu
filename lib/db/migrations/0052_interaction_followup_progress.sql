ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "completedSteps" json DEFAULT '[]'::json NOT NULL;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "plan" json;
