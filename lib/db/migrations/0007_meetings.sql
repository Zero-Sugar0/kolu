CREATE TABLE "Meeting" ("botId" text NOT NULL,"botName" varchar(100) NOT NULL,"createdAt" timestamp DEFAULT now() NOT NULL,"endedAt" timestamp,"error" text,"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,"meetingUrl" text NOT NULL,"status" varchar(40) DEFAULT 'joining' NOT NULL,"transcript" json DEFAULT '[]'::json NOT NULL,"updatedAt" timestamp DEFAULT now() NOT NULL,"userId" uuid NOT NULL);
--> statement-breakpoint
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "Meeting_userId_createdAt_idx" ON "Meeting" USING btree ("userId","createdAt");
--> statement-breakpoint
CREATE UNIQUE INDEX "Meeting_botId_idx" ON "Meeting" USING btree ("botId");
