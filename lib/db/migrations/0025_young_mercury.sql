ALTER TABLE "VoiceAgent" ADD COLUMN "apps" json DEFAULT '[]'::json NOT NULL;--> statement-breakpoint
ALTER TABLE "VoiceAgent" ADD COLUMN "businessName" varchar(120) DEFAULT '' NOT NULL;