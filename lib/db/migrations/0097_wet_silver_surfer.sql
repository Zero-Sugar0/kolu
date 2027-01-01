CREATE TABLE "BillingCharge" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotencyKey" varchar(200) NOT NULL,
	"kind" varchar(40) NOT NULL,
	"payload" jsonb,
	"polarReported" boolean DEFAULT false NOT NULL,
	"sourceId" varchar(80) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"usageRecorded" boolean DEFAULT false NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "BillingCharge" ADD CONSTRAINT "BillingCharge_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "BillingCharge_idempotencyKey_idx" ON "BillingCharge" USING btree ("idempotencyKey");--> statement-breakpoint
CREATE UNIQUE INDEX "BillingCharge_userId_kind_sourceId_idx" ON "BillingCharge" USING btree ("userId","kind","sourceId");