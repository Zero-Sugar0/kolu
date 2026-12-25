CREATE TABLE "BackgroundFailure" (
	"attempts" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"error" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(40) NOT NULL,
	"sourceId" text NOT NULL,
	"status" varchar(16) DEFAULT 'open' NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "BusinessPolicy" (
	"autoApprove" json DEFAULT '[]'::json NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"quietHours" json,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EventTriggerFilter" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rules" json DEFAULT '{}'::json NOT NULL,
	"triggerSlug" text NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "InstalledRecipe" (
	"approvalPolicy" json DEFAULT '{}'::json NOT NULL,
	"config" json DEFAULT '{}'::json NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kpiTargets" json DEFAULT '{}'::json NOT NULL,
	"lastRunAt" timestamp with time zone,
	"nextRunAt" timestamp with time zone,
	"recipeId" varchar(120) NOT NULL,
	"scheduleKind" varchar(40),
	"status" varchar(16) DEFAULT 'enabled' NOT NULL,
	"title" varchar(200) NOT NULL,
	"triggerFilter" json,
	"triggerSlug" text,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "RecipeRun" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"error" text,
	"finishedAt" timestamp with time zone,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotencyKey" varchar(160) NOT NULL,
	"installedRecipeId" uuid NOT NULL,
	"outputSummary" text,
	"retryCount" integer DEFAULT 0 NOT NULL,
	"startedAt" timestamp with time zone,
	"status" varchar(24) DEFAULT 'queued' NOT NULL,
	"stepSummary" text,
	"triggerEventId" text,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AgentTimer" ADD COLUMN "deadLetteredAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ComposioTriggerEvent" ADD COLUMN "deadLetteredAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "BackgroundFailure" ADD CONSTRAINT "BackgroundFailure_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "BusinessPolicy" ADD CONSTRAINT "BusinessPolicy_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "EventTriggerFilter" ADD CONSTRAINT "EventTriggerFilter_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "InstalledRecipe" ADD CONSTRAINT "InstalledRecipe_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "RecipeRun" ADD CONSTRAINT "RecipeRun_installedRecipeId_InstalledRecipe_id_fk" FOREIGN KEY ("installedRecipeId") REFERENCES "public"."InstalledRecipe"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "RecipeRun" ADD CONSTRAINT "RecipeRun_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "BackgroundFailure_source_sourceId_idx" ON "BackgroundFailure" USING btree ("source","sourceId");--> statement-breakpoint
CREATE INDEX "BackgroundFailure_userId_status_idx" ON "BackgroundFailure" USING btree ("userId","status");--> statement-breakpoint
CREATE UNIQUE INDEX "EventTriggerFilter_userId_triggerSlug_idx" ON "EventTriggerFilter" USING btree ("userId","triggerSlug");--> statement-breakpoint
CREATE UNIQUE INDEX "InstalledRecipe_userId_recipeId_idx" ON "InstalledRecipe" USING btree ("userId","recipeId");--> statement-breakpoint
CREATE INDEX "InstalledRecipe_status_nextRunAt_idx" ON "InstalledRecipe" USING btree ("status","nextRunAt");--> statement-breakpoint
CREATE INDEX "InstalledRecipe_userId_triggerSlug_idx" ON "InstalledRecipe" USING btree ("userId","triggerSlug");--> statement-breakpoint
CREATE UNIQUE INDEX "RecipeRun_idempotencyKey_idx" ON "RecipeRun" USING btree ("idempotencyKey");--> statement-breakpoint
CREATE INDEX "RecipeRun_userId_createdAt_idx" ON "RecipeRun" USING btree ("userId","createdAt");--> statement-breakpoint
CREATE INDEX "RecipeRun_installedRecipeId_idx" ON "RecipeRun" USING btree ("installedRecipeId");