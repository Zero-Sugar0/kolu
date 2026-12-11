ALTER TABLE "InteractionFollowup" ADD COLUMN "completedSteps" json DEFAULT '[]'::json NOT NULL;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN "plan" json;