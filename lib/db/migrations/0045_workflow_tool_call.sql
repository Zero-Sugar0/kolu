CREATE TABLE "WorkflowToolCall" (
	"id" text PRIMARY KEY NOT NULL,
	"output" jsonb,
	"status" varchar(16) DEFAULT 'started' NOT NULL,
	"toolName" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
