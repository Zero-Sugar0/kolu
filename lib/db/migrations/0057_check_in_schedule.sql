-- The fixed check-in and digest settings become one schedule: the owner's times of day and
-- the weekdays they apply to. Existing owners keep the times their settings meant: every 4
-- hours, or 08:00 for a daily review or digest. Anyone with both off gets no times.
ALTER TABLE "User" ADD COLUMN "checkInTimes" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "checkInDays" integer[] DEFAULT '{1,2,3,4,5,6,7}' NOT NULL;--> statement-breakpoint
UPDATE "User" SET "checkInTimes" = CASE
  WHEN "checkInFrequency" = 'every-4-hours' OR "digestFrequency" = 'every-4-hours'
    THEN ARRAY['08:00','12:00','16:00','20:00']::text[]
  WHEN "checkInFrequency" = 'daily' OR "digestFrequency" = 'daily'
    THEN ARRAY['08:00']::text[]
  ELSE '{}'::text[]
END;--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "checkInFrequency";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "digestFrequency";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "lastDailyCheckAt";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "lastDigestAt";
