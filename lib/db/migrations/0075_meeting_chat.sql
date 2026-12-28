ALTER TABLE "Meeting" ADD COLUMN "chat" jsonb DEFAULT '[]'::jsonb NOT NULL;
