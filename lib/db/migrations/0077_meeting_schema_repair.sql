-- Repair production databases that served the Meetings page before 0075/0076
-- landed, or that skipped those migrations. Every statement is idempotent.
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "chat" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "calendarEventId" text;--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "inspectScreen" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "joinAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "media" jsonb;--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "screenshareFrame" jsonb;--> statement-breakpoint
UPDATE "Meeting" SET "chat" = '[]'::jsonb WHERE "chat" IS NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Meeting_calendarEventId_idx" ON "Meeting" USING btree ("calendarEventId");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "MeetingCalendar" (
	"autoJoinDefault" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"email" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" varchar(40) NOT NULL,
	"recallCalendarId" text NOT NULL,
	"status" varchar(40) DEFAULT 'connecting' NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "MeetingCalendarEvent" (
	"autoJoin" boolean DEFAULT false NOT NULL,
	"botId" text,
	"calendarId" uuid NOT NULL,
	"endTime" timestamp with time zone,
	"id" text PRIMARY KEY NOT NULL,
	"isDeleted" boolean DEFAULT false NOT NULL,
	"meetingId" uuid,
	"meetingUrl" text,
	"startTime" timestamp with time zone,
	"title" text DEFAULT '' NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MeetingCalendar" ADD CONSTRAINT "MeetingCalendar_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MeetingCalendarEvent" ADD CONSTRAINT "MeetingCalendarEvent_calendarId_MeetingCalendar_id_fk" FOREIGN KEY ("calendarId") REFERENCES "public"."MeetingCalendar"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MeetingCalendarEvent" ADD CONSTRAINT "MeetingCalendarEvent_meetingId_Meeting_id_fk" FOREIGN KEY ("meetingId") REFERENCES "public"."Meeting"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MeetingCalendarEvent" ADD CONSTRAINT "MeetingCalendarEvent_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "MeetingCalendar_recallCalendarId_idx" ON "MeetingCalendar" USING btree ("recallCalendarId");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "MeetingCalendar_userId_platform_idx" ON "MeetingCalendar" USING btree ("userId","platform");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "MeetingCalendar_userId_idx" ON "MeetingCalendar" USING btree ("userId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "MeetingCalendarEvent_userId_startTime_idx" ON "MeetingCalendarEvent" USING btree ("userId","startTime");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "MeetingCalendarEvent_calendarId_idx" ON "MeetingCalendarEvent" USING btree ("calendarId");
