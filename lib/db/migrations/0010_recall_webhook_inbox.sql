CREATE TABLE IF NOT EXISTS "RecallWebhookEvent" (
  "id" text PRIMARY KEY NOT NULL,
  "payload" json NOT NULL,
  "status" varchar(16) DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "qstashMessageId" text,
  "error" text,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "RecallWebhookEvent_status_updatedAt_idx"
  ON "RecallWebhookEvent" USING btree ("status", "updatedAt");
