ALTER TABLE "ParticipantNameMap" ALTER COLUMN "email" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ParticipantNameMap" ADD COLUMN "declined" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ParticipantNameMap" ADD COLUMN "source" varchar(32) DEFAULT 'owner_confirmed' NOT NULL;