CREATE TABLE IF NOT EXISTS "BillingCharge" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotencyKey" varchar(200) NOT NULL,
	"kind" varchar(40) NOT NULL,
	"payload" jsonb,
	"polarReported" boolean DEFAULT false NOT NULL,
	"sourceId" varchar(80) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"usageRecorded" boolean DEFAULT false NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
-- Snapshot gap: 0091/0092 already added these columns, but 0093's snapshot omitted them.
ALTER TABLE "AgentMemoryFile" ADD COLUMN IF NOT EXISTS "writtenBy" varchar(16);--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnId" varchar(80);--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnStartedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "BillingCharge" ADD CONSTRAINT "BillingCharge_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "BillingCharge_idempotencyKey_idx" ON "BillingCharge" USING btree ("idempotencyKey");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "BillingCharge_userId_kind_sourceId_idx" ON "BillingCharge" USING btree ("userId","kind","sourceId");
