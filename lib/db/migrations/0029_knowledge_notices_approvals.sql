CREATE TABLE "KnowledgeEntry" (
	"content" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(16) DEFAULT 'owner' NOT NULL,
	"tags" json DEFAULT '[]'::json NOT NULL,
	"title" varchar(160) NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "OwnerNotice" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered" varchar(16) NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"text" text NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "MissionApproval" ALTER COLUMN "missionId" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "KnowledgeEntry" ADD CONSTRAINT "KnowledgeEntry_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "OwnerNotice" ADD CONSTRAINT "OwnerNotice_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "KnowledgeEntry_userId_idx" ON "KnowledgeEntry" USING btree ("userId");--> statement-breakpoint
CREATE INDEX "OwnerNotice_userId_createdAt_idx" ON "OwnerNotice" USING btree ("userId","createdAt");