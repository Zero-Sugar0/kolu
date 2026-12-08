ALTER TABLE "User" ADD COLUMN "subscriptionCancelAtPeriodEnd" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "subscriptionPeriodEndsAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "subscriptionTrialEndsAt" timestamp with time zone;