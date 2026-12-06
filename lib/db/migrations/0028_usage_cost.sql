ALTER TABLE "UsageEvent" ADD COLUMN "costUsd" real DEFAULT 0 NOT NULL;
--> statement-breakpoint
UPDATE "UsageEvent" SET "costUsd" = "quantity" * CASE "kind" WHEN 'chat_message' THEN 0.003 WHEN 'mission_cycle' THEN 0.015 WHEN 'voice_minute' THEN 0.089 WHEN 'meeting_hour' THEN 1.11 ELSE 0 END;
