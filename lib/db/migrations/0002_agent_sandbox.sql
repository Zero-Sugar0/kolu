CREATE TABLE "AgentSandbox" (
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"daytonaId" text NOT NULL,
	"deletedAt" timestamp,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AgentSandbox" ADD CONSTRAINT "AgentSandbox_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "AgentSandbox_userId_idx" ON "AgentSandbox" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "AgentSandbox_userId_daytonaId_idx" ON "AgentSandbox" USING btree ("userId","daytonaId");