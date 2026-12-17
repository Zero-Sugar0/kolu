CREATE TABLE "AuthToken" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purpose" varchar(24) NOT NULL,
	"tokenHash" varchar(64) NOT NULL,
	"usedAt" timestamp with time zone,
	"userId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "WorkspaceInvite" (
	"acceptedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"email" varchar(254) NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invitedById" uuid NOT NULL,
	"revokedAt" timestamp with time zone,
	"role" varchar(16) NOT NULL,
	"tokenHash" varchar(64) NOT NULL,
	"workspaceId" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "WorkspaceMember" (
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"invitedById" uuid,
	"role" varchar(16) NOT NULL,
	"userId" uuid PRIMARY KEY NOT NULL,
	"workspaceId" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AuthToken" ADD CONSTRAINT "AuthToken_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "WorkspaceInvite" ADD CONSTRAINT "WorkspaceInvite_invitedById_User_id_fk" FOREIGN KEY ("invitedById") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "WorkspaceInvite" ADD CONSTRAINT "WorkspaceInvite_workspaceId_User_id_fk" FOREIGN KEY ("workspaceId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_invitedById_User_id_fk" FOREIGN KEY ("invitedById") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "WorkspaceMember" ADD CONSTRAINT "WorkspaceMember_workspaceId_User_id_fk" FOREIGN KEY ("workspaceId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "AuthToken_tokenHash_idx" ON "AuthToken" USING btree ("tokenHash");--> statement-breakpoint
CREATE INDEX "AuthToken_userId_idx" ON "AuthToken" USING btree ("userId");--> statement-breakpoint
CREATE UNIQUE INDEX "WorkspaceInvite_tokenHash_idx" ON "WorkspaceInvite" USING btree ("tokenHash");--> statement-breakpoint
CREATE INDEX "WorkspaceInvite_workspaceId_idx" ON "WorkspaceInvite" USING btree ("workspaceId");--> statement-breakpoint
CREATE INDEX "WorkspaceMember_workspaceId_idx" ON "WorkspaceMember" USING btree ("workspaceId");--> statement-breakpoint
-- Accounts that already exist were created before email confirmation, so they are
-- marked confirmed. Only new sign-ups must confirm their address.
UPDATE "User" SET "emailVerified" = true WHERE "emailVerified" = false;
