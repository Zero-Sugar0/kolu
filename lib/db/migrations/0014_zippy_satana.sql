CREATE TABLE "ChannelConnection" (
	"chatId" uuid NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"externalTenantId" text NOT NULL,
	"externalUserId" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"preferredForUpdates" boolean DEFAULT false NOT NULL,
	"provider" varchar(16) NOT NULL,
	"threadId" text NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ChannelLinkCode" (
	"consumedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codeHash" text NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ChannelConnection" ADD CONSTRAINT "ChannelConnection_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ChannelConnection" ADD CONSTRAINT "ChannelConnection_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ChannelLinkCode" ADD CONSTRAINT "ChannelLinkCode_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ChannelConnection_identity_idx" ON "ChannelConnection" USING btree ("provider","externalTenantId","externalUserId");--> statement-breakpoint
CREATE INDEX "ChannelConnection_userId_idx" ON "ChannelConnection" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "ChannelLinkCode_codeHash_idx" ON "ChannelLinkCode" USING btree ("codeHash");--> statement-breakpoint
CREATE INDEX "ChannelLinkCode_userId_createdAt_idx" ON "ChannelLinkCode" USING btree ("userId","createdAt");