import "server-only";

import type { ModelMessage, ToolSet } from "ai";
import { and, eq } from "drizzle-orm";
import { createAgent } from "@/lib/ai/subagents/agents";
import { AGENTS } from "@/lib/ai/subagents/departments";
import { db } from "@/lib/db/queries";
import { departmentRun } from "@/lib/db/schema";

const NO_SUMMARY = "The agent returned no summary.";

export type DepartmentChunkResult = {
  done: boolean;
  runId: string;
  summary: string | null;
};

function summaryFromMessages(messages: ModelMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "assistant") {
      continue;
    }
    if (typeof message.content === "string" && message.content.trim()) {
      return message.content.trim();
    }
    if (Array.isArray(message.content)) {
      const text = message.content
        .flatMap((part) =>
          part.type === "text" && part.text.trim() ? [part.text] : []
        )
        .join("\n")
        .trim();
      if (text) {
        return text;
      }
    }
  }
  return NO_SUMMARY;
}

export async function loadOrCreateDepartmentRun(input: {
  agent: string;
  chatId?: string;
  task: string;
  toolCallId: string;
  userId: string;
}) {
  const [existing] = await db
    .select()
    .from(departmentRun)
    .where(
      and(
        eq(departmentRun.userId, input.userId),
        eq(departmentRun.toolCallId, input.toolCallId)
      )
    )
    .limit(1);
  if (existing) {
    return existing;
  }
  const [created] = await db
    .insert(departmentRun)
    .values({
      agent: input.agent,
      chatId: input.chatId ?? null,
      messages: [],
      status: "running",
      stepsDone: 0,
      task: input.task,
      toolCallId: input.toolCallId,
      userId: input.userId,
    })
    .returning();
  if (!created) {
    throw new Error("Could not start the department run.");
  }
  return created;
}

export async function runDepartmentChunk(input: {
  apps?: ToolSet;
  chatId?: string;
  modelId: string;
  runId: string;
  userId: string;
}): Promise<DepartmentChunkResult> {
  const [run] = await db
    .select()
    .from(departmentRun)
    .where(eq(departmentRun.id, input.runId))
    .limit(1);
  if (!run) {
    throw new Error("Department run not found.");
  }
  if (run.status !== "running") {
    return { done: true, runId: run.id, summary: run.summary };
  }
  const spec = AGENTS.find((item) => item.name === run.agent);
  if (!spec) {
    await db
      .update(departmentRun)
      .set({
        status: "failed",
        summary: `Unknown agent: ${run.agent}`,
        updatedAt: new Date(),
      })
      .where(eq(departmentRun.id, run.id));
    return {
      done: true,
      runId: run.id,
      summary: `Unknown agent: ${run.agent}`,
    };
  }
  if (run.stepsDone >= spec.maxSteps) {
    const summary = run.summary ?? NO_SUMMARY;
    await db
      .update(departmentRun)
      .set({ status: "done", summary, updatedAt: new Date() })
      .where(eq(departmentRun.id, run.id));
    return { done: true, runId: run.id, summary };
  }

  const nextSteps = run.stepsDone + 1;
  const agent = await createAgent(
    run.agent,
    {
      apps: input.apps,
      chatId: input.chatId,
      ledgerPrefix: run.id,
      ledgerStep: nextSteps,
      modelId: input.modelId,
      userId: input.userId,
    },
    nextSteps
  );
  const prior = (run.messages ?? []) as ModelMessage[];
  const result = await agent.generate(
    prior.length > 0 ? { messages: prior } : { prompt: run.task }
  );
  const messages = (result.response?.messages ?? prior) as ModelMessage[];
  const summary = result.text?.trim() || summaryFromMessages(messages);
  const finished = nextSteps >= spec.maxSteps || result.finishReason === "stop";
  await db
    .update(departmentRun)
    .set({
      messages,
      status: finished ? "done" : "running",
      stepsDone: nextSteps,
      summary: finished ? summary : run.summary,
      updatedAt: new Date(),
    })
    .where(eq(departmentRun.id, run.id));
  return {
    done: finished,
    runId: run.id,
    summary: finished ? summary : null,
  };
}
