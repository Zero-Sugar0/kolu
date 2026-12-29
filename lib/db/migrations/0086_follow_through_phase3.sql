ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "followupChasersEnabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "followupChaseCadence" varchar(16) DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "followupCallRetriesEnabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "followupVoicemailBehavior" varchar(24) DEFAULT 'hangup_draft' NOT NULL;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "loopStage" varchar(16);--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "memoryNoteWrittenAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "lastReplyAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "lastReplySummary" text;--> statement-breakpoint
ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "chaseStage" varchar(24);--> statement-breakpoint
ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "escalatedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "acknowledgedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "repliedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "InteractionCommitment" ADD COLUMN IF NOT EXISTS "contactId" uuid;--> statement-breakpoint
ALTER TABLE "ContactInteraction" ADD COLUMN IF NOT EXISTS "kind" varchar(16) DEFAULT 'meeting' NOT NULL;--> statement-breakpoint
ALTER TABLE "ContactInteraction" ADD COLUMN IF NOT EXISTS "occurredAt" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "ContactInteraction" ADD COLUMN IF NOT EXISTS "summary" text;--> statement-breakpoint
ALTER TABLE "ContactInteraction" ADD COLUMN IF NOT EXISTS "replyText" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ContactInteraction_contactId_occurredAt_idx" ON "ContactInteraction" USING btree ("contactId","occurredAt");--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN IF NOT EXISTS "answeredBy" varchar(32);--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN IF NOT EXISTS "voicemail" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN IF NOT EXISTS "retryCount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN IF NOT EXISTS "retryOfId" uuid;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_contactId_Contact_id_fk" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
