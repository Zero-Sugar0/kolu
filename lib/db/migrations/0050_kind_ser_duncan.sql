ALTER TABLE "VoiceBusiness" ADD COLUMN "addressParts" json;--> statement-breakpoint
ALTER TABLE "VoiceBusiness" ADD COLUMN "domain" varchar(253) DEFAULT '' NOT NULL;