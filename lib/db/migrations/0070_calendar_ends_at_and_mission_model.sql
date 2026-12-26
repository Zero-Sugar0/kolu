ALTER TABLE "Mission" ALTER COLUMN "modelId" SET DEFAULT 'openai/gpt-6-luna';--> statement-breakpoint
ALTER TABLE "CalendarEvent" ADD COLUMN IF NOT EXISTS "endsAt" timestamp with time zone;