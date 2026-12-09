CREATE TABLE "Invoice" (
	"amountPaid" text DEFAULT '0.00' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"currency" varchar(3) NOT NULL,
	"customerEmail" varchar(320),
	"customerName" varchar(200) NOT NULL,
	"dueDate" date NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"issueDate" date NOT NULL,
	"lines" jsonb NOT NULL,
	"notes" text,
	"number" varchar(32) NOT NULL,
	"paidAt" timestamp with time zone,
	"sentAt" timestamp with time zone,
	"status" varchar(20) NOT NULL,
	"subtotal" text NOT NULL,
	"taxTotal" text NOT NULL,
	"total" text NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "InvoiceCounter" (
	"next" integer DEFAULT 1 NOT NULL,
	"userId" uuid NOT NULL,
	"year" integer NOT NULL,
	CONSTRAINT "InvoiceCounter_userId_year_pk" PRIMARY KEY("userId","year")
);
--> statement-breakpoint
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "InvoiceCounter" ADD CONSTRAINT "InvoiceCounter_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "Invoice_userId_number_idx" ON "Invoice" USING btree ("userId","number");--> statement-breakpoint
CREATE INDEX "Invoice_userId_status_idx" ON "Invoice" USING btree ("userId","status");