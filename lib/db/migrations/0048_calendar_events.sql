CREATE TABLE "CalendarEvent" (
	"cancelledAt" timestamp with time zone,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notes" text,
	"remindAt" timestamp with time zone,
	"source" varchar DEFAULT 'agent' NOT NULL,
	"startsAt" timestamp with time zone NOT NULL,
	"status" varchar DEFAULT 'active' NOT NULL,
	"timerId" uuid,
	"title" text NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_timerId_AgentTimer_id_fk" FOREIGN KEY ("timerId") REFERENCES "public"."AgentTimer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "CalendarEvent_userId_startsAt_idx" ON "CalendarEvent" USING btree ("userId","startsAt");