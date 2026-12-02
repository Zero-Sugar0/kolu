CREATE TABLE "AgentTimer" (
	"attempts" integer DEFAULT 0 NOT NULL,
	"chatId" uuid,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"cron" text,
	"error" text,
	"fireAt" timestamp with time zone,
	"firedAt" timestamp with time zone,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotencyKey" text,
	"kind" varchar DEFAULT 'reminder' NOT NULL,
	"label" text NOT NULL,
	"payload" text NOT NULL,
	"qstashMessageId" text,
	"result" text,
	"scheduleId" text,
	"status" varchar DEFAULT 'scheduling' NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AgentTimer" ADD CONSTRAINT "AgentTimer_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AgentTimer" ADD CONSTRAINT "AgentTimer_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "AgentTimer_userId_status_idx" ON "AgentTimer" USING btree ("userId","status");--> statement-breakpoint
CREATE UNIQUE INDEX "AgentTimer_userId_idempotencyKey_idx" ON "AgentTimer" USING btree ("userId","idempotencyKey");
