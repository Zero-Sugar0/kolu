CREATE TABLE "CreditTopUp" (
	"credits" integer NOT NULL,
	"expiresAt" timestamp with time zone,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"polarOrderId" varchar(80) NOT NULL,
	"productId" varchar(80) NOT NULL,
	"purchasedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"refundedAt" timestamp with time zone,
	"remainingCredits" integer NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CreditTopUpDebit" (
	"credits" integer NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservationStepId" text NOT NULL,
	"topUpId" uuid NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ChatCreditReservation" ADD COLUMN "planCredits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ChatCreditReservation" ADD COLUMN "releasedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ChatCreditReservation" ADD COLUMN "topUpCredits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "ChatCreditReservation" SET "planCredits" = "credits" WHERE "planCredits" = 0 AND "topUpCredits" = 0;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "overageSpendCapCents" integer;--> statement-breakpoint
ALTER TABLE "CreditTopUp" ADD CONSTRAINT "CreditTopUp_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "CreditTopUpDebit" ADD CONSTRAINT "CreditTopUpDebit_topUpId_CreditTopUp_id_fk" FOREIGN KEY ("topUpId") REFERENCES "public"."CreditTopUp"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "CreditTopUpDebit" ADD CONSTRAINT "CreditTopUpDebit_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "CreditTopUp_polarOrderId_idx" ON "CreditTopUp" USING btree ("polarOrderId");--> statement-breakpoint
CREATE INDEX "CreditTopUp_userId_purchasedAt_idx" ON "CreditTopUp" USING btree ("userId","purchasedAt");--> statement-breakpoint
CREATE INDEX "CreditTopUpDebit_reservationStepId_idx" ON "CreditTopUpDebit" USING btree ("reservationStepId");