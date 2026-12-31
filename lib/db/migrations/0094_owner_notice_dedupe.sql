ALTER TABLE "AgentMemoryFile" ADD COLUMN IF NOT EXISTS "writtenBy" varchar(16);--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnId" varchar(80);--> statement-breakpoint
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnStartedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "OwnerNotice" ADD COLUMN IF NOT EXISTS "dedupeKey" varchar(200);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "OwnerNotice_userId_dedupeKey_idx" ON "OwnerNotice" USING btree ("userId","dedupeKey");--> statement-breakpoint
ALTER TABLE "AgentTimer" ADD COLUMN IF NOT EXISTS "deliveredFiredAt" timestamp with time zone;
