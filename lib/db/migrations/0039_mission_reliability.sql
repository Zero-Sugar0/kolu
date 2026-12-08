CREATE TABLE "MissionActionLog" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"error" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" varchar(64) NOT NULL,
	"missionId" uuid NOT NULL,
	"output" json,
	"status" varchar(16) NOT NULL,
	"toolName" varchar(120) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "MissionActionLog_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "Mission" ADD COLUMN "stallNotifiedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Mission" ADD COLUMN "startAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "MissionActionLog" ADD CONSTRAINT "MissionActionLog_missionId_Mission_id_fk" FOREIGN KEY ("missionId") REFERENCES "public"."Mission"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "MissionActionLog_missionId_idx" ON "MissionActionLog" USING btree ("missionId");