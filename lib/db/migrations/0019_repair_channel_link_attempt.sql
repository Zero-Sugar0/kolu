CREATE TABLE IF NOT EXISTS "ChannelLinkAttempt" (
  "attempts" integer DEFAULT 0 NOT NULL,
  "externalTenantId" text NOT NULL,
  "externalUserId" text NOT NULL,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "provider" varchar(16) NOT NULL,
  "updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
  "windowStartedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ADD COLUMN IF NOT EXISTS "attempts" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ADD COLUMN IF NOT EXISTS "externalTenantId" text;
--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ADD COLUMN IF NOT EXISTS "externalUserId" text;
--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ADD COLUMN IF NOT EXISTS "provider" varchar(16);
--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ADD COLUMN IF NOT EXISTS "updatedAt" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ADD COLUMN IF NOT EXISTS "windowStartedAt" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ChannelLinkAttempt_identity_idx" ON "ChannelLinkAttempt" USING btree ("provider", "externalTenantId", "externalUserId");
