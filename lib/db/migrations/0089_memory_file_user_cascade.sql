ALTER TABLE "AgentMemoryFile" DROP CONSTRAINT IF EXISTS "AgentMemoryFile_userId_User_id_fk";
--> statement-breakpoint
ALTER TABLE "AgentMemoryFile" ADD CONSTRAINT "AgentMemoryFile_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
