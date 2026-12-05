ALTER TABLE "Mission" ADD COLUMN "chatId" uuid;--> statement-breakpoint
ALTER TABLE "Mission" ADD COLUMN "modelId" varchar(120) DEFAULT 'nvidia/nemotron-3.5-lightning-free' NOT NULL;--> statement-breakpoint
ALTER TABLE "Mission" ADD CONSTRAINT "Mission_chatId_Chat_id_fk" FOREIGN KEY ("chatId") REFERENCES "public"."Chat"("id") ON DELETE set null ON UPDATE no action;