import "server-only";

import type { ModelMessage, ToolSet } from "ai";
import { and, eq } from "drizzle-orm";
import {
  createAgent,
  type SubagentProviderOptions,
} from "@/lib/ai/subagents/agents";
import {
  departmentChunkBudget,
  messagesAfterChunk,
  seedDepartmentMessages,
  stepsTakenInChunk,
} from "@/lib/ai/subagents/department-messages";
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
  providerOptions?: SubagentProviderOptions;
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

  const budget = departmentChunkBudget(run.stepsDone, spec.maxSteps);
  const agent = await createAgent(
    run.agent,
    {
      apps: input.apps,
      chatId: input.chatId,
      ledgerPrefix: run.id,
      ledgerStep: run.stepsDone,
      modelId: input.modelId,
      providerOptions: input.providerOptions,
      userId: input.userId,
    },
    budget
  );
  const prior = seedDepartmentMessages(
    (run.messages ?? []) as ModelMessage[],
    run.task
  );
  const result = await agent.generate({ messages: prior });
  const messages = messagesAfterChunk(
    prior,
    result.responseMessages as ModelMessage[]
  );
  const taken = stepsTakenInChunk(result.steps?.length, budget);
  const stepsDone = run.stepsDone + taken;
  const summary = result.text?.trim() || summaryFromMessages(messages);
  const finished = stepsDone >= spec.maxSteps || result.finishReason === "stop";
  await db
    .update(departmentRun)
    .set({
      messages,
      status: finished ? "done" : "running",
      stepsDone,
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
