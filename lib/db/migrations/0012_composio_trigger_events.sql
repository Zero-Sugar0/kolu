CREATE TABLE "ComposioTriggerEvent" (
	"attempts" integer DEFAULT 0 NOT NULL,
	"chatId" uuid,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"error" text,
	"id" text PRIMARY KEY NOT NULL,
	"payload" json NOT NULL,
	"qstashMessageId" text,
	"result" text,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"triggerSlug" text NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ComposioTriggerEvent" ADD CONSTRAINT "ComposioTriggerEvent_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ComposioTriggerEvent" ADD CONSTRAINT "ComposioTriggerEvent_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ComposioTriggerEvent_status_updatedAt_idx" ON "ComposioTriggerEvent" USING btree ("status","updatedAt");