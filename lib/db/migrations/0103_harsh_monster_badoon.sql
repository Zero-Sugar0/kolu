CREATE TABLE "AppSweepPlan" (
	"blockedUntil" timestamp with time zone,
	"category" varchar(40) NOT NULL,
	"failCount" integer DEFAULT 0 NOT NULL,
	"generatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"lastError" text,
	"lastFailedAt" timestamp with time zone,
	"plan" jsonb NOT NULL,
	"toolListHash" text NOT NULL,
	"toolkitSlug" varchar(80) PRIMARY KEY NOT NULL
);
