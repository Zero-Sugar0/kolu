CREATE INDEX IF NOT EXISTS "User_isAnonymous_idx" ON "User" USING btree ("isAnonymous");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "User_isAnonymous_id_idx" ON "User" USING btree ("isAnonymous","id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Mission_status_runId_idx" ON "Mission" USING btree ("status","runId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "MissionEvent_missionId_createdAt_idx" ON "MissionEvent" USING btree ("missionId","createdAt");
