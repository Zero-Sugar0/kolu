ALTER TABLE "Meeting" ADD COLUMN IF NOT EXISTS "chat" jsonb DEFAULT '[]'::jsonb NOT NULL;
