CREATE TABLE "VoiceDoNotCall" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"e164" varchar(20) NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN "brief" json;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD COLUMN "purpose" varchar(300);--> statement-breakpoint
ALTER TABLE "VoiceDoNotCall" ADD CONSTRAINT "VoiceDoNotCall_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "VoiceDoNotCall_userId_e164_key" ON "VoiceDoNotCall" USING btree ("userId","e164");