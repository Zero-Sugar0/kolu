ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnId" varchar(80);
ALTER TABLE "Chat" ADD COLUMN IF NOT EXISTS "activeTurnStartedAt" timestamp with time zone;
