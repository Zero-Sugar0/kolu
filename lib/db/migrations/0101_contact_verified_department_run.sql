CREATE TABLE "DepartmentRun" (
	"agent" varchar(80) NOT NULL,
	"chatId" uuid,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(16) DEFAULT 'running' NOT NULL,
	"stepsDone" integer DEFAULT 0 NOT NULL,
	"summary" text,
	"task" text NOT NULL,
	"toolCallId" text NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Contact" ALTER COLUMN "verified" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "Contact" ADD COLUMN "doNotContact" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "DepartmentRun" ADD CONSTRAINT "DepartmentRun_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "DepartmentRun_userId_toolCallId_idx" ON "DepartmentRun" USING btree ("userId","toolCallId");--> statement-breakpoint
CREATE INDEX "DepartmentRun_chatId_idx" ON "DepartmentRun" USING btree ("chatId");