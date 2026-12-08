ALTER TABLE "User" ADD COLUMN "polarSubscriptionId" varchar(64);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "subscriptionEventAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "subscriptionPlan" varchar(20);--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "subscriptionStatus" varchar(30);