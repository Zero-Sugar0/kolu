CREATE TABLE "ChannelLinkAttempt" (
	"attempts" integer DEFAULT 0 NOT NULL,
	"externalTenantId" text NOT NULL,
	"externalUserId" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" varchar(16) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"windowStartedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "ChannelLinkAttempt_identity_idx" ON "ChannelLinkAttempt" USING btree ("provider","externalTenantId","externalUserId");