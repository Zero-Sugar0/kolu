CREATE TABLE "ChatSteer" (
	"chatId" uuid NOT NULL,
	"consumedAt" timestamp with time zone,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"text" text NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ChatSteer" ADD CONSTRAINT "ChatSteer_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ChatSteer" ADD CONSTRAINT "ChatSteer_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ChatSteer_chatId_idx" ON "ChatSteer" USING btree ("chatId","consumedAt");