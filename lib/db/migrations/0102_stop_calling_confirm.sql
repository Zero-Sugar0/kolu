ALTER TABLE "VoiceCall" ADD COLUMN "stopCallingAskedTurn" integer;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN "stopCallingJevRejected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN "stopCallingState" varchar(16) DEFAULT 'none' NOT NULL;
