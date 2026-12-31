CREATE TABLE IF NOT EXISTS "ChatCreditReservation" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"credits" integer NOT NULL,
	"periodStart" timestamp with time zone NOT NULL,
	"stepId" text PRIMARY KEY NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AgentMemoryFile" ADD COLUMN IF NOT EXISTS "writtenBy" varchar(16);--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnId" varchar(80);--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnStartedAt" timestamp with time zone;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ChatCreditReservation" ADD CONSTRAINT "ChatCreditReservation_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ChatCreditReservation_userId_idx" ON "ChatCreditReservation" USING btree ("userId");
