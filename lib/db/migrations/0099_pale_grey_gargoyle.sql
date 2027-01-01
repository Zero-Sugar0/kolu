CREATE TABLE "ParticipantNameMap" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"email" varchar(320) NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nameKey" varchar(200) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ParticipantNameMap" ADD CONSTRAINT "ParticipantNameMap_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ParticipantNameMap_user_name_idx" ON "ParticipantNameMap" USING btree ("userId","nameKey");