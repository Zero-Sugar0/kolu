import "server-only";

import { eq } from "drizzle-orm";
import { getStepMetadata } from "workflow";
import { db } from "@/lib/db/queries";
import { workflowToolCall } from "@/lib/db/schema";
import { isReadOnlyTool } from "@/lib/workflows/read-only-tool";
import { logStepEvent } from "@/lib/workflows/step-errors";

// A tool that changes something outside the app (sends, creates, pays) must not
// run twice when its step is replayed. Its outcome is recorded under the step
// ID before and after the call. A replay returns the recorded outcome. A row
// still "started" means the process stopped mid-call, so the run reports the
// outcome as unknown instead of calling the tool again.

const UNKNOWN_OUTCOME =
  "may already have run and its result was not recorded, so it was not run again. Check the result before retrying.";

export async function runToolOnce(
  toolName: string,
  execute: () => Promise<unknown>,
  ledgerId?: string,
  options?: { record?: boolean }
): Promise<unknown> {
  const record = options?.record ?? !isReadOnlyTool(toolName);
  if (!record) {
    return await execute();
  }

  const { stepId } = getStepMetadata();
  const id = ledgerId ?? stepId;
  const now = new Date();
  const claimed = await db
    .insert(workflowToolCall)
    .values({
      createdAt: now,
      id,
      status: "started",
      toolName,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: workflowToolCall.id });

  if (claimed.length === 0) {
    const [existing] = await db
      .select()
      .from(workflowToolCall)
      .where(eq(workflowToolCall.id, id))
      .limit(1);
    logStepEvent("info", "workflow.tool.replayed", {
      status: existing?.status,
      stepId: id,
      toolName,
    });
    if (existing?.status === "done") {
      return existing.output ?? null;
    }
    if (existing?.status === "failed") {
      return existing.output ?? { error: `${toolName} failed earlier.` };
    }
    return { error: `${toolName} ${UNKNOWN_OUTCOME}` };
  }

  try {
    const output = await execute();
    await recordOutcome(id, "done", output ?? null);
    return output;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordOutcome(id, "failed", {
      error: `${toolName} failed: ${message}`,
    });
    throw error;
  }
}

// Failing to write the outcome must not fail a call that already happened. The
// row stays "started", so a replay reports the outcome as unknown.
async function recordOutcome(
  stepId: string,
  status: "done" | "failed",
  output: unknown
): Promise<void> {
  try {
    await db
      .update(workflowToolCall)
      .set({ output, status, updatedAt: new Date() })
      .where(eq(workflowToolCall.id, stepId));
  } catch (error) {
    logStepEvent("error", "workflow.tool.outcome_not_recorded", {
      message: error instanceof Error ? error.message.slice(0, 300) : "error",
      status,
      stepId,
    });
  }
}
