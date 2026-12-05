CREATE TABLE "Mission" (
	"completedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"cycles" integer DEFAULT 0 NOT NULL,
	"goal" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lastError" text,
	"rules" json NOT NULL,
	"runId" text,
	"status" varchar(16) DEFAULT 'active' NOT NULL,
	"stoppedAt" timestamp with time zone,
	"title" varchar(200) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "MissionApproval" (
	"action" varchar(40) NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"decidedAt" timestamp with time zone,
	"decisionNote" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"missionId" uuid NOT NULL,
	"payload" json,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"summary" text NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "MissionEvent" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"data" json,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(40) NOT NULL,
	"missionId" uuid NOT NULL,
	"summary" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Mission" ADD CONSTRAINT "Mission_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD CONSTRAINT "MissionApproval_missionId_Mission_id_fk" FOREIGN KEY ("missionId") REFERENCES "public"."Mission"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MissionApproval" ADD CONSTRAINT "MissionApproval_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MissionEvent" ADD CONSTRAINT "MissionEvent_missionId_Mission_id_fk" FOREIGN KEY ("missionId") REFERENCES "public"."Mission"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "Mission_userId_status_idx" ON "Mission" USING btree ("userId","status");--> statement-breakpoint
CREATE INDEX "MissionApproval_userId_status_idx" ON "MissionApproval" USING btree ("userId","status");--> statement-breakpoint
CREATE INDEX "MissionApproval_missionId_idx" ON "MissionApproval" USING btree ("missionId");--> statement-breakpoint
CREATE INDEX "MissionEvent_missionId_idx" ON "MissionEvent" USING btree ("missionId");