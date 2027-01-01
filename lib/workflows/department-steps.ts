import type { ChatToolContext } from "@/lib/ai/chat-tools";
import {
  type DepartmentChunkResult,
  loadOrCreateDepartmentRun,
  runDepartmentChunk,
} from "@/lib/ai/subagents/department-checkpoint";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { withStepErrors } from "@/lib/workflows/step-errors";
import type { ToolStepResult } from "@/lib/workflows/tool-bridge";

export async function startDepartmentRunStep(args: {
  agent: string;
  context: ChatToolContext;
  task: string;
  toolCallId: string;
}): Promise<{ done: boolean; runId: string; summary: string | null }> {
  "use step";

  return await withStepErrors("startDepartmentRun", async () => {
    const run = await loadOrCreateDepartmentRun({
      agent: args.agent,
      chatId: args.context.chatId,
      task: args.task,
      toolCallId: args.toolCallId,
      userId: args.context.userId,
    });
    return {
      done: run.status !== "running",
      runId: run.id,
      summary: run.summary,
    };
  });
}

export async function runDepartmentChunkStep(args: {
  context: ChatToolContext;
  runId: string;
}): Promise<DepartmentChunkResult> {
  "use step";

  return await withStepErrors("runDepartmentChunk", async () => {
    const apps =
      args.context.supportsTools && args.context.userType !== "guest"
        ? await getAppsAgentTools(args.context.userId)
        : {};
    return await runDepartmentChunk({
      apps,
      chatId: args.context.chatId,
      modelId: args.context.modelId,
      runId: args.runId,
      userId: args.context.userId,
    });
  });
}

runDepartmentChunkStep.maxRetries = 0;

export async function runDurableDelegate(args: {
  context: ChatToolContext;
  input: unknown;
  toolCallId: string;
}): Promise<ToolStepResult> {
  const payload = (args.input ?? {}) as { agent?: unknown; task?: unknown };
  const agent = typeof payload.agent === "string" ? payload.agent : "";
  const task = typeof payload.task === "string" ? payload.task : "";
  if (!(agent && task)) {
    return {
      modelOutput: null,
      output: { error: "delegate needs an agent and a task." },
    };
  }
  let state = await startDepartmentRunStep({
    agent,
    context: args.context,
    task,
    toolCallId: args.toolCallId,
  });
  while (!state.done) {
    // biome-ignore lint/performance/noAwaitInLoops: each department chunk must finish before the next starts
    state = await runDepartmentChunkStep({
      context: args.context,
      runId: state.runId,
    });
  }
  const summary = state.summary ?? "The agent returned no summary.";
  return {
    modelOutput: { type: "text", value: summary },
    output: summary,
  };
}
