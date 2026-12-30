CREATE TABLE "ForgeCall" (
	"billedCustomerUsd" real DEFAULT 0 NOT NULL,
	"billedProviderUsd" real DEFAULT 0 NOT NULL,
	"callId" varchar(120) PRIMARY KEY NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"overage" boolean DEFAULT false NOT NULL,
	"pending" boolean DEFAULT false NOT NULL,
	"settled" boolean DEFAULT false NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"usageEventId" uuid,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ForgeCall" ADD CONSTRAINT "ForgeCall_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ForgeCall_userId_idx" ON "ForgeCall" USING btree ("userId");
