-- Production can have the migration recorded as applied while the unique index
-- used by ON CONFLICT is missing or has the wrong definition (0019 skips the
-- index when a same-named index already exists). Repair it deterministically.

-- Drop rows that cannot satisfy the identity key.
DELETE FROM "ChannelLinkAttempt"
WHERE "provider" IS NULL
   OR "externalTenantId" IS NULL
   OR "externalUserId" IS NULL;--> statement-breakpoint

-- Keep one row per identity (the most recently updated), so the unique index can be built.
DELETE FROM "ChannelLinkAttempt" a
USING "ChannelLinkAttempt" b
WHERE a."provider" = b."provider"
  AND a."externalTenantId" = b."externalTenantId"
  AND a."externalUserId" = b."externalUserId"
  AND (a."updatedAt", a.ctid) < (b."updatedAt", b.ctid);--> statement-breakpoint

ALTER TABLE "ChannelLinkAttempt" ALTER COLUMN "provider" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ALTER COLUMN "externalTenantId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "ChannelLinkAttempt" ALTER COLUMN "externalUserId" SET NOT NULL;--> statement-breakpoint

DROP INDEX IF EXISTS "ChannelLinkAttempt_identity_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "ChannelLinkAttempt_identity_idx" ON "ChannelLinkAttempt" USING btree ("provider","externalTenantId","externalUserId");
