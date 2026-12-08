ALTER TABLE "User" ALTER COLUMN "checkInFrequency" SET DEFAULT 'off';--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "digestFrequency" SET DEFAULT 'off';--> statement-breakpoint
UPDATE "User" SET "checkInFrequency" = 'off', "digestFrequency" = 'off';
