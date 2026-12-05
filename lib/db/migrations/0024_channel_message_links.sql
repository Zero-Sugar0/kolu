CREATE TABLE "ChannelMessageLink" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"externalMessageId" text NOT NULL,
	"externalThreadId" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messageId" uuid NOT NULL,
	"provider" varchar(16) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ChannelMessageLink" ADD CONSTRAINT "ChannelMessageLink_messageId_Message_v2_id_fk" FOREIGN KEY ("messageId") REFERENCES "public"."Message_v2"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ChannelMessageLink_identity_idx" ON "ChannelMessageLink" USING btree ("provider","externalMessageId");--> statement-breakpoint
CREATE INDEX "ChannelMessageLink_messageId_idx" ON "ChannelMessageLink" USING btree ("messageId");