CREATE TABLE "VoiceBusiness" (
	"address" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"hours" text DEFAULT '' NOT NULL,
	"name" varchar(120) DEFAULT '' NOT NULL,
	"policies" text DEFAULT '' NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "VoiceBusiness" ADD CONSTRAINT "VoiceBusiness_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "VoiceBusiness" ("userId", "name", "description", "updatedAt")
SELECT DISTINCT ON ("userId") "userId", "businessName", "businessDescription", now()
FROM "VoiceAgent"
WHERE "businessName" <> ''
ORDER BY "userId", "createdAt"
ON CONFLICT ("userId") DO NOTHING;
