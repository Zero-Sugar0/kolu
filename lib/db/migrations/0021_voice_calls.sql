CREATE TABLE "VoiceAccount" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"twilioAccountSid" varchar(64) NOT NULL,
	"twilioAuthTokenEnc" text NOT NULL,
	"userId" uuid NOT NULL,
	CONSTRAINT "VoiceAccount_userId_unique" UNIQUE("userId")
);
--> statement-breakpoint
CREATE TABLE "VoiceAgent" (
	"businessDescription" text DEFAULT '' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"greeting" text DEFAULT '' NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mayDo" text DEFAULT '' NOT NULL,
	"mayNotDo" text DEFAULT '' NOT NULL,
	"name" varchar(120) NOT NULL,
	"thinkModel" varchar(120) NOT NULL,
	"thinkProvider" varchar(40) NOT NULL,
	"transferNumber" varchar(20),
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL,
	"voice" varchar(60) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "VoiceCall" (
	"agentId" uuid,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"direction" varchar(10) NOT NULL,
	"durationSeconds" integer,
	"endedAt" timestamp with time zone,
	"endedReason" varchar(60),
	"fromNumber" varchar(20) NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messages" json DEFAULT '[]'::json NOT NULL,
	"phoneNumberId" uuid,
	"startedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(16) DEFAULT 'queued' NOT NULL,
	"toNumber" varchar(20) NOT NULL,
	"transcript" json DEFAULT '[]'::json NOT NULL,
	"twilioSid" varchar(64),
	"userId" uuid NOT NULL,
	CONSTRAINT "VoiceCall_twilioSid_unique" UNIQUE("twilioSid")
);
--> statement-breakpoint
CREATE TABLE "VoicePhoneNumber" (
	"agentId" uuid,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"e164" varchar(20) NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"locality" varchar(120),
	"monthlyCostCents" integer NOT NULL,
	"priceCents" integer NOT NULL,
	"region" varchar(60),
	"twilioSid" varchar(64) NOT NULL,
	"userId" uuid NOT NULL,
	CONSTRAINT "VoicePhoneNumber_e164_unique" UNIQUE("e164"),
	CONSTRAINT "VoicePhoneNumber_twilioSid_unique" UNIQUE("twilioSid")
);
--> statement-breakpoint
ALTER TABLE "VoiceAccount" ADD CONSTRAINT "VoiceAccount_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "VoiceAgent" ADD CONSTRAINT "VoiceAgent_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD CONSTRAINT "VoiceCall_agentId_VoiceAgent_id_fk" FOREIGN KEY ("agentId") REFERENCES "public"."VoiceAgent"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD CONSTRAINT "VoiceCall_phoneNumberId_VoicePhoneNumber_id_fk" FOREIGN KEY ("phoneNumberId") REFERENCES "public"."VoicePhoneNumber"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "VoiceCall" ADD CONSTRAINT "VoiceCall_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "VoicePhoneNumber" ADD CONSTRAINT "VoicePhoneNumber_agentId_VoiceAgent_id_fk" FOREIGN KEY ("agentId") REFERENCES "public"."VoiceAgent"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "VoicePhoneNumber" ADD CONSTRAINT "VoicePhoneNumber_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "VoiceCall_userId_startedAt_idx" ON "VoiceCall" USING btree ("userId","startedAt");--> statement-breakpoint
CREATE INDEX "VoicePhoneNumber_userId_idx" ON "VoicePhoneNumber" USING btree ("userId");