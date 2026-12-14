import { type ModelCallStreamPart, WorkflowAgent } from "@ai-sdk/workflow";
import { isStepCount, type ModelMessage } from "ai";
import { getWorkflowMetadata, getWritable } from "workflow";
import type { ChatToolContext } from "@/lib/ai/chat-tools";
import { withToolFinderFor } from "@/lib/ai/guest-tools";
import { formatModelError } from "@/lib/ai/model-errors";
import { toolApprovalRules } from "@/lib/ai/tool-approvals";
import { creditCheckStep } from "@/lib/workflows/credit-steps";
import { takeSteersStep } from "@/lib/workflows/steer-steps";
import {
  bridgeToolManifest,
  type ToolManifestEntry,
} from "@/lib/workflows/tool-bridge";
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
  const tools = withToolFinderFor(
    bridgeToolManifest(input.manifest, (args) =>
      runChatToolStep({ context: input.context, ...args })
    ),
    input.context.userType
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
    // Every tool is active on a durable turn. A tool the model has not loaded
    // would otherwise fail with NoSuchToolError, and the SDK cannot repair that
    // call from inside a workflow: a repair callback is not serializable. The
    // cost is larger tool schemas on each step.
    // Messages the person sent during this turn are added here, at the start of
    // the next model step, the same as on the legacy path.
    // Each model step is checked against the credits left. A step that finds none
    // stops the turn.
    prepareStep: async ({ messages }) => {
      await creditCheckStep({
        modelId: input.context.modelId,
        userId: input.context.userId,
        userType: input.context.userType,
      });
      const steered = await takeSteersStep({
        chatId: input.context.chatId,
        userId: input.context.userId,
      });
      return {
        activeTools: Object.keys(tools),
        ...(steered.length > 0
          ? {
              messages: [
                ...messages,
                ...steered.map((row) => ({
                  content: [{ text: row.text, type: "text" as const }],
                  role: "user" as const,
                })),
              ],
            }
          : {}),
      };
    },
    providerOptions: input.context.providerOptions as never,
    // No repairToolCall here: the durable agent stores its options as step arguments,
    // and a function cannot be stored. Invalid tool input fails as it would without repair.
    // Purchases wait for the user. The run stops at the request, and the answer
    // comes back as a new turn (see the chat route).
    stopWhen: isStepCount(input.maxSteps),
    // No telemetry integration is registered. With telemetry on, the SDK
    // sends each error to a step, and a gateway error object cannot be stored.
    telemetry: { isEnabled: false },
    toolApproval: toolApprovalRules,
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
