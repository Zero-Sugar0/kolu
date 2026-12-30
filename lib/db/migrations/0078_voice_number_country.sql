ALTER TABLE "VoicePhoneNumber" ADD COLUMN IF NOT EXISTS "country" varchar(2) DEFAULT 'US' NOT NULL;
