ALTER TABLE "Meeting" ADD COLUMN "activity" json DEFAULT '[]'::json NOT NULL;
--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN "aiModel" varchar(100) DEFAULT 'openai/gpt-6-luna' NOT NULL;
--> statement-breakpoint
ALTER TABLE "Meeting" ADD COLUMN "voiceModel" varchar(80) DEFAULT 'flux-alexis-en' NOT NULL;
