ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "autoSendRecap" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "recap" json;--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "recapStatus" varchar(24);--> statement-breakpoint
ALTER TABLE "InteractionFollowup" ADD COLUMN IF NOT EXISTS "unresolvedParticipants" json DEFAULT '[]'::json NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "Contact" (
	"company" varchar(200),
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"leadId" uuid,
	"name" varchar(200),
	"source" varchar(32) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL,
	"verified" boolean DEFAULT true NOT NULL,
	"verifiedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ContactIdentifier" (
	"contactId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(16) NOT NULL,
	"userId" uuid NOT NULL,
	"value" varchar(320) NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ContactInteraction" (
	"contactId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"followupKey" text NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "Contact" ADD CONSTRAINT "Contact_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "Contact" ADD CONSTRAINT "Contact_leadId_AutopilotLead_id_fk" FOREIGN KEY ("leadId") REFERENCES "public"."AutopilotLead"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ContactIdentifier" ADD CONSTRAINT "ContactIdentifier_contactId_Contact_id_fk" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ContactIdentifier" ADD CONSTRAINT "ContactIdentifier_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ContactInteraction" ADD CONSTRAINT "ContactInteraction_contactId_Contact_id_fk" FOREIGN KEY ("contactId") REFERENCES "public"."Contact"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ContactInteraction" ADD CONSTRAINT "ContactInteraction_followupKey_InteractionFollowup_key_fk" FOREIGN KEY ("followupKey") REFERENCES "public"."InteractionFollowup"("key") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ContactInteraction" ADD CONSTRAINT "ContactInteraction_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Contact_userId_idx" ON "Contact" USING btree ("userId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Contact_leadId_idx" ON "Contact" USING btree ("leadId");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ContactIdentifier_userId_value_idx" ON "ContactIdentifier" USING btree ("userId","value");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ContactIdentifier_contactId_idx" ON "ContactIdentifier" USING btree ("contactId");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ContactInteraction_contact_followup_idx" ON "ContactInteraction" USING btree ("contactId","followupKey");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ContactInteraction_followupKey_idx" ON "ContactInteraction" USING btree ("followupKey");
