import { type ModelCallStreamPart, WorkflowAgent } from "@ai-sdk/workflow";
import { isStepCount, type ModelMessage } from "ai";
import { getWorkflowMetadata, getWritable } from "workflow";
import type { ChatToolContext } from "@/lib/ai/chat-tools";
import { formatModelError } from "@/lib/ai/model-errors";
import { activeToolNames, withToolFinder } from "@/lib/ai/tool-pool";
import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";
import {
  bridgeToolManifest,
  type ToolManifestEntry,
} from "@/lib/workflows/tool-bridge";
import { repairUnloadedToolCall } from "@/lib/workflows/tool-repair";
import {
  persistDurableReplyStep,
  runChatToolStep,
} from "@/lib/workflows/tool-steps";

export type DurableChatInput = {
  assistantMessageId: string;
  context: ChatToolContext;
  instructions: string;
  manifest: ToolManifestEntry[];
  maxSteps: number;
  messages: ModelMessage[];
  modelName: string;
};

// One chat turn as a durable run. Each model call is a step, and each tool
// call runs as a step with retries, so a crash or redeploy resumes the turn
// instead of losing it. The model can take as many steps as maxSteps allows,
// where the legacy route stops after 5.
export async function durableChatTurn(input: DurableChatInput) {
  "use workflow";

  const { workflowRunId } = getWorkflowMetadata();
  const tools = withToolFinder(
    bridgeToolManifest(input.manifest, (args) =>
      runChatToolStep({ context: input.context, ...args })
    )
  );

  const agent = new WorkflowAgent({
    // The tool steps take only their input. Storing the conversation again for
    // every tool call would multiply the run's size.
    includeMessagesInToolExecution: false,
    instructions: input.instructions,
    // A model id string is serializable. A model object is not, so the step
    // would fail to serialize its arguments. The SDK resolves the id through
    // the AI gateway, the same as getLanguageModel does.
    model: input.context.modelId,
    // WorkflowAgent hands prepareStep provider-format messages. Their tool
    // results have the same shape poolPrepareStep reads, so it is safe to cast.
    prepareStep: ({ messages }) => ({
      activeTools: activeToolNames(
        tools,
        messages as unknown as ModelMessage[]
      ),
    }),
    providerOptions: input.context.providerOptions as never,
    // A call to a tool the model has not loaded becomes a findTools call, so the
    // model loads the schema and calls the tool on the next step.
    repairToolCall: async ({ error, toolCall }) =>
      repairUnloadedToolCall(toolCall, error, tools),
    // Purchases wait for the user. The run stops at the request, and the answer
    // comes back as a new turn (see the chat route).
    stopWhen: isStepCount(input.maxSteps),
    // No telemetry integration is registered. With telemetry on, the SDK
    // sends each error to a step, and a gateway error object cannot be stored.
    telemetry: { isEnabled: false },
    toolApproval: chuskyApprovalRules,
    tools,
  });

  let status: "completed" | "failed" = "completed";
  let failureText: string | undefined;
  try {
    await agent.stream({
      messages: input.messages,
      writable: getWritable<ModelCallStreamPart>(),
    });
  } catch (error) {
    status = "failed";
    // Only the text is kept: an error object cannot be stored in a run.
    failureText = formatModelError(error, input.modelName);
    console.error("[durable] turn failed", {
      chatId: input.context.chatId,
      error: error instanceof Error ? error.message : String(error),
      runId: workflowRunId,
    });
  }

  // The workflow saves its own reply from its run stream, so the reply is kept
  // even if the browser tab closed during the run.
  await persistDurableReplyStep({
    chatId: input.context.chatId,
    failureText,
    messageId: input.assistantMessageId,
    runId: workflowRunId,
    status,
  });
}
