CREATE TABLE "Autopilot" (
	"budgetCents" integer DEFAULT 0 NOT NULL,
	"channels" json DEFAULT '[]'::json NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"deadline" timestamp with time zone,
	"goal" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(40) NOT NULL,
	"lastReport" text,
	"lastRunAt" timestamp with time zone,
	"name" varchar(120) NOT NULL,
	"profile" json DEFAULT '{}'::json NOT NULL,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"target" integer DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AutopilotLead" (
	"autopilotId" uuid NOT NULL,
	"company" varchar(200),
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"domain" varchar(200),
	"email" varchar(320),
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"leadKey" varchar(400) NOT NULL,
	"name" varchar(200) NOT NULL,
	"profile" json DEFAULT '{}'::json NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"source" varchar(80) NOT NULL,
	"status" varchar(24) DEFAULT 'new' NOT NULL,
	"title" varchar(200),
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AutopilotTouch" (
	"body" text NOT NULL,
	"channel" varchar(40) NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"leadId" uuid NOT NULL,
	"providerRef" varchar(200),
	"replyAt" timestamp with time zone,
	"replyText" text,
	"sentAt" timestamp with time zone NOT NULL,
	"subject" varchar(300),
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Autopilot" ADD CONSTRAINT "Autopilot_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AutopilotLead" ADD CONSTRAINT "AutopilotLead_autopilotId_Autopilot_id_fk" FOREIGN KEY ("autopilotId") REFERENCES "public"."Autopilot"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AutopilotLead" ADD CONSTRAINT "AutopilotLead_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AutopilotTouch" ADD CONSTRAINT "AutopilotTouch_leadId_AutopilotLead_id_fk" FOREIGN KEY ("leadId") REFERENCES "public"."AutopilotLead"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AutopilotTouch" ADD CONSTRAINT "AutopilotTouch_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "Autopilot_userId_idx" ON "Autopilot" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "AutopilotLead_autopilot_key_idx" ON "AutopilotLead" USING btree ("autopilotId","leadKey");--> statement-breakpoint
CREATE INDEX "AutopilotLead_userId_key_idx" ON "AutopilotLead" USING btree ("userId","leadKey");--> statement-breakpoint
CREATE INDEX "AutopilotTouch_leadId_idx" ON "AutopilotTouch" USING btree ("leadId");