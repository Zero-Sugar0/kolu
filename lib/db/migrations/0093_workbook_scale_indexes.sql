CREATE INDEX IF NOT EXISTS "AutopilotTouch_userId_idx" ON "AutopilotTouch" USING btree ("userId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ComposioTriggerEvent_userId_createdAt_idx" ON "ComposioTriggerEvent" USING btree ("userId","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "InteractionFollowup_userId_createdAt_idx" ON "InteractionFollowup" USING btree ("userId","createdAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "KnowledgeEntry_userId_updatedAt_idx" ON "KnowledgeEntry" USING btree ("userId","updatedAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Plan_userId_updatedAt_idx" ON "Plan" USING btree ("userId","updatedAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "PlanStep_userId_idx" ON "PlanStep" USING btree ("userId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "PlanStep_planId_position_idx" ON "PlanStep" USING btree ("planId","position");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Task_userId_dueAt_idx" ON "Task" USING btree ("userId","dueAt");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Task_planId_idx" ON "Task" USING btree ("planId");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "Task_userId_updatedAt_idx" ON "Task" USING btree ("userId","updatedAt");
