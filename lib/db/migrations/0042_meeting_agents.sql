CREATE TABLE "MeetingAgent" (
	"aiModel" varchar(100) NOT NULL,
	"apps" json DEFAULT '[]'::json NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"greeting" text DEFAULT '' NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mayDo" text DEFAULT '' NOT NULL,
	"mayNotDo" text DEFAULT '' NOT NULL,
	"name" varchar(120) NOT NULL,
	"role" text DEFAULT '' NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL,
	"voiceModel" varchar(80) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN "agentId" uuid;--> statement-breakpoint
ALTER TABLE "MeetingAgent" ADD CONSTRAINT "MeetingAgent_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "MeetingAgent_userId_idx" ON "MeetingAgent" USING btree ("userId");--> statement-breakpoint
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_agentId_MeetingAgent_id_fk" FOREIGN KEY ("agentId") REFERENCES "public"."MeetingAgent"("id") ON DELETE set null ON UPDATE no action;