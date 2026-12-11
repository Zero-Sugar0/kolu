ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "deferrals" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "startedSteps" json DEFAULT '[]'::json NOT NULL;
