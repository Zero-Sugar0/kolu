ALTER TABLE "User" ADD COLUMN "lastChatId" uuid;--> statement-breakpoint
CREATE INDEX "Message_v2_chatId_idx" ON "Message_v2" USING btree ("chatId");