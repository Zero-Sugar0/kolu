ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "purpose" text;--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "purposeInstructions" text;
