CREATE TABLE "ChatCreditPeriod" (
	"periodStart" timestamp with time zone NOT NULL,
	"used" integer DEFAULT 0 NOT NULL,
	"userId" uuid NOT NULL,
	CONSTRAINT "ChatCreditPeriod_userId_periodStart_pk" PRIMARY KEY("userId","periodStart")
);
--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "subscriptionPeriodStartsAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ChatCreditPeriod" ADD CONSTRAINT "ChatCreditPeriod_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;