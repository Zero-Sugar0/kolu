CREATE TABLE "ReachRunCharge" (
	"askedProviderUsd" real DEFAULT 0 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotencyKey" varchar(255),
	"overage" boolean DEFAULT false NOT NULL,
	"reservationId" uuid,
	"runId" varchar(80) NOT NULL,
	"settled" boolean DEFAULT false NOT NULL,
	"settledCustomerUsd" real,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ReachRunCharge" ADD CONSTRAINT "ReachRunCharge_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ReachRunCharge_userId_runId_idx" ON "ReachRunCharge" USING btree ("userId","runId");--> statement-breakpoint
CREATE UNIQUE INDEX "ReachRunCharge_userId_idempotencyKey_idx" ON "ReachRunCharge" USING btree ("userId","idempotencyKey");
