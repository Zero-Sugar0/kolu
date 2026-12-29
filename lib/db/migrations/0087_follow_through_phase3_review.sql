ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "blockedReason" text;--> statement-breakpoint
ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "escalationTaskId" uuid;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_escalationTaskId_Task_id_fk" FOREIGN KEY ("escalationTaskId") REFERENCES "public"."Task"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
