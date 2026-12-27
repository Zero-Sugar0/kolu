CREATE TABLE "MissionCycleBilling" (
	"attempt" integer NOT NULL,
	"charged" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"cycle" integer NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"missionId" uuid NOT NULL,
	"periodStart" timestamp with time zone,
	"released" boolean DEFAULT false NOT NULL,
	"reserved" integer DEFAULT 0 NOT NULL,
	"usageRecorded" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "MissionCycleBilling" ADD CONSTRAINT "MissionCycleBilling_missionId_Mission_id_fk" FOREIGN KEY ("missionId") REFERENCES "public"."Mission"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "MissionCycleBilling_mission_cycle_attempt_idx" ON "MissionCycleBilling" USING btree ("missionId","cycle","attempt");
