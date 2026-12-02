ALTER TABLE "AgentSandbox" RENAME COLUMN "daytonaId" TO "providerSandboxId";
ALTER TABLE "AgentSandbox" ADD COLUMN "provider" varchar(32) NOT NULL DEFAULT 'daytona';
ALTER TABLE "AgentSandbox" ADD COLUMN "volumeId" text;
ALTER TABLE "AgentSandbox" ADD COLUMN "workspaceKey" text;
ALTER TABLE "AgentSandbox" ADD COLUMN "state" varchar(24) NOT NULL DEFAULT 'stopped';
ALTER TABLE "AgentSandbox" ADD COLUMN "lastActivityAt" timestamp;
ALTER TABLE "AgentSandbox" ADD COLUMN "lastSnapshotId" text;
ALTER TABLE "AgentSandbox" ADD COLUMN "archivedAt" timestamp;
ALTER TABLE "AgentSandbox" ADD COLUMN "updatedAt" timestamp DEFAULT now() NOT NULL;
UPDATE "AgentSandbox" SET "workspaceKey" = "id"::text WHERE "workspaceKey" IS NULL;
ALTER TABLE "AgentSandbox" ALTER COLUMN "workspaceKey" SET NOT NULL;
DROP INDEX IF EXISTS "AgentSandbox_userId_daytonaId_idx";
CREATE UNIQUE INDEX "AgentSandbox_userId_providerSandboxId_idx" ON "AgentSandbox" USING btree ("userId", "providerSandboxId");
CREATE UNIQUE INDEX "AgentSandbox_userId_workspaceKey_idx" ON "AgentSandbox" USING btree ("userId", "workspaceKey");
CREATE TABLE "ComputerSnapshot" (
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "notes" text,
  "snapshotRef" text NOT NULL,
  "userId" uuid NOT NULL,
  "workspaceId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ComputerSnapshot" ADD CONSTRAINT "ComputerSnapshot_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "ComputerSnapshot" ADD CONSTRAINT "ComputerSnapshot_workspaceId_AgentSandbox_id_fk" FOREIGN KEY ("workspaceId") REFERENCES "public"."AgentSandbox"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "ComputerSnapshot_workspaceId_idx" ON "ComputerSnapshot" USING btree ("workspaceId");
--> statement-breakpoint
CREATE INDEX "ComputerSnapshot_userId_idx" ON "ComputerSnapshot" USING btree ("userId");
--> statement-breakpoint
CREATE TABLE "ComputerProcess" (
  "command" text NOT NULL,
  "createdAt" timestamp DEFAULT now() NOT NULL,
  "cwd" text,
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "lastCheckedAt" timestamp,
  "logPath" text NOT NULL,
  "pid" integer,
  "port" integer,
  "processKey" text NOT NULL,
  "scriptPath" text NOT NULL,
  "startedAt" timestamp,
  "status" varchar(24) DEFAULT 'starting' NOT NULL,
  "stoppedAt" timestamp,
  "updatedAt" timestamp DEFAULT now() NOT NULL,
  "userId" uuid NOT NULL,
  "workspaceId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ComputerProcess" ADD CONSTRAINT "ComputerProcess_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "ComputerProcess" ADD CONSTRAINT "ComputerProcess_workspaceId_AgentSandbox_id_fk" FOREIGN KEY ("workspaceId") REFERENCES "public"."AgentSandbox"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "ComputerProcess_workspaceId_idx" ON "ComputerProcess" USING btree ("workspaceId");
--> statement-breakpoint
CREATE UNIQUE INDEX "ComputerProcess_workspaceId_processKey_idx" ON "ComputerProcess" USING btree ("workspaceId", "processKey");
--> statement-breakpoint
ALTER TABLE "ComputerSnapshot" RENAME COLUMN "providerSnapshotId" TO "snapshotRef";