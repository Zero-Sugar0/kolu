-- The fixed check-in and digest settings become one schedule: the owner's times of day and
-- the weekdays they apply to. Existing owners keep the times their settings meant: every 4
-- hours, or 08:00 for a daily review or digest. Anyone with both off gets no times.
-- Safe to run again: each step applies only when its column is still there.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "checkInTimes" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "checkInDays" integer[] DEFAULT '{1,2,3,4,5,6,7}' NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'User' AND column_name = 'checkInFrequency') THEN
  UPDATE "User" SET "checkInTimes" = CASE
    WHEN "checkInFrequency" = 'every-4-hours' OR "digestFrequency" = 'every-4-hours'
      THEN ARRAY['08:00','12:00','16:00','20:00']::text[]
    WHEN "checkInFrequency" = 'daily' OR "digestFrequency" = 'daily'
      THEN ARRAY['08:00']::text[]
    ELSE '{}'::text[]
  END;
 END IF;
END $$;--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN IF EXISTS "checkInFrequency";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN IF EXISTS "digestFrequency";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN IF EXISTS "lastDailyCheckAt";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN IF EXISTS "lastDigestAt";
