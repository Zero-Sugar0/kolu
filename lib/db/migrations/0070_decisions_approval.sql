CREATE TABLE "DecisionLog" (
	"chatId" uuid,
	"confidence" real,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(40) NOT NULL,
	"latencyMs" integer,
	"metadata" jsonb,
	"missionId" uuid,
	"modelId" varchar(120) NOT NULL,
	"outcome" varchar(40) NOT NULL,
	"probabilities" jsonb,
	"shadowMode" boolean DEFAULT false NOT NULL,
	"userId" uuid
);
--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "approvalMode" varchar(20) DEFAULT 'always_ask' NOT NULL;--> statement-breakpoint
ALTER TABLE "DecisionLog" ADD CONSTRAINT "DecisionLog_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "DecisionLog_userId_createdAt_idx" ON "DecisionLog" USING btree ("userId","createdAt");--> statement-breakpoint
CREATE INDEX "DecisionLog_kind_createdAt_idx" ON "DecisionLog" USING btree ("kind","createdAt");