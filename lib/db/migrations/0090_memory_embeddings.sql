CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "autoMemoryEnabled" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "BusinessMemory" ADD COLUMN IF NOT EXISTS "autoSaved" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "BusinessMemory" ADD COLUMN IF NOT EXISTS "contentHash" text;
--> statement-breakpoint
ALTER TABLE "BusinessMemory" ADD COLUMN IF NOT EXISTS "embedding" vector(1536);
--> statement-breakpoint
ALTER TABLE "BusinessMemory" ADD COLUMN IF NOT EXISTS "source" varchar(32);
--> statement-breakpoint
ALTER TABLE "BusinessMemory" ADD COLUMN IF NOT EXISTS "sourceId" text;
--> statement-breakpoint
ALTER TABLE "KnowledgeEntry" ADD COLUMN IF NOT EXISTS "contentHash" text;
--> statement-breakpoint
ALTER TABLE "KnowledgeEntry" ADD COLUMN IF NOT EXISTS "embedding" vector(1536);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "MemoryFileChunk" (
	"chunkIndex" integer NOT NULL,
	"content" text NOT NULL,
	"contentHash" text NOT NULL,
	"embedding" vector(1536),
	"fileId" uuid NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "MemoryExtractCursor" (
	"extractedThrough" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(32) NOT NULL,
	"sourceId" text NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MemoryFileChunk" ADD CONSTRAINT "MemoryFileChunk_fileId_AgentMemoryFile_id_fk" FOREIGN KEY ("fileId") REFERENCES "public"."AgentMemoryFile"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MemoryFileChunk" ADD CONSTRAINT "MemoryFileChunk_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "MemoryExtractCursor" ADD CONSTRAINT "MemoryExtractCursor_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "MemoryFileChunk_fileId_chunkIndex_idx" ON "MemoryFileChunk" USING btree ("fileId","chunkIndex");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "MemoryFileChunk_userId_idx" ON "MemoryFileChunk" USING btree ("userId");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "MemoryExtractCursor_user_source_idx" ON "MemoryExtractCursor" USING btree ("userId","source","sourceId");
