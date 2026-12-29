ALTER TABLE "CalendarEvent" ADD COLUMN IF NOT EXISTS "idempotencyKey" text;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "CalendarEvent_userId_idempotencyKey_idx" ON "CalendarEvent" USING btree ("userId","idempotencyKey");--> statement-breakpoint
ALTER TABLE "Mission" ADD COLUMN IF NOT EXISTS "idempotencyKey" text;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "Mission_userId_idempotencyKey_idx" ON "Mission" USING btree ("userId","idempotencyKey");--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "decisions" json DEFAULT '[]'::json NOT NULL;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "outcome" json;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "InteractionCommitment" (
	"approvalId" uuid,
	"assignee" text,
	"assigneeType" varchar(16) DEFAULT 'owner' NOT NULL,
	"calendarEventId" uuid,
	"chaseCount" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text NOT NULL,
	"dueAt" timestamp with time zone,
	"evidenceQuote" text,
	"followupKey" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"lastChasedAt" timestamp with time zone,
	"missionId" uuid,
	"priority" varchar(16) DEFAULT 'medium' NOT NULL,
	"sourceId" text NOT NULL,
	"sourceKind" varchar(16) NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"taskId" uuid,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_approvalId_MissionApproval_id_fk" FOREIGN KEY ("approvalId") REFERENCES "public"."MissionApproval"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_calendarEventId_CalendarEvent_id_fk" FOREIGN KEY ("calendarEventId") REFERENCES "public"."CalendarEvent"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_followupKey_InteractionFollowup_key_fk" FOREIGN KEY ("followupKey") REFERENCES "public"."InteractionFollowup"("key") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_missionId_Mission_id_fk" FOREIGN KEY ("missionId") REFERENCES "public"."Mission"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_taskId_Task_id_fk" FOREIGN KEY ("taskId") REFERENCES "public"."Task"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "InteractionCommitment" ADD CONSTRAINT "InteractionCommitment_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "InteractionCommitment_userId_key_idx" ON "InteractionCommitment" USING btree ("userId","key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "InteractionCommitment_followupKey_idx" ON "InteractionCommitment" USING btree ("followupKey");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "InteractionCommitment_userId_status_idx" ON "InteractionCommitment" USING btree ("userId","status");
