import { type ModelCallStreamPart, WorkflowAgent } from "@ai-sdk/workflow";
import { hasToolCall, isStepCount, type ModelMessage } from "ai";
import { getWorkflowMetadata, getWritable } from "workflow";
import type { ChatToolContext } from "@/lib/ai/chat-tools";
import { withToolFinderFor } from "@/lib/ai/guest-tools";
import { stallStopWhen } from "@/lib/ai/loop-guard";
import { formatModelError } from "@/lib/ai/model-errors";
import { poolPrepareStep } from "@/lib/ai/tool-pool";
import { creditCheckStep } from "@/lib/workflows/credit-steps";
import { durableToolApprovalRules } from "@/lib/workflows/durable-tool-approval";
import { repairDurableToolCall } from "@/lib/workflows/repair-step";
import { takeSteersStep } from "@/lib/workflows/steer-steps";
import {
  bridgeToolManifest,
  type ToolManifestEntry,
} from "@/lib/workflows/tool-bridge";
import {
  persistDurableReplyStep,
  runChatToolStep,
} from "@/lib/workflows/tool-steps";

function latestUserText(messages: ModelMessage[]): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") {
      continue;
    }
    if (typeof message.content === "string" && message.content.trim()) {
      return message.content.trim().slice(0, 4000);
    }
    if (Array.isArray(message.content)) {
      const text = message.content
        .flatMap((part) =>
          part.type === "text" && part.text.trim() ? [part.text] : []
        )
        .join(" ")
        .trim();
      if (text) {
        return text.slice(0, 4000);
      }
    }
  }
  return null;
}

export type DurableChatInput = {
  assistantMessageId: string;
  context: ChatToolContext;
  instructions: string;
  turnId?: string;
  manifest: ToolManifestEntry[];
  maxSteps: number;
  messages: ModelMessage[];
  modelName: string;
};

// One chat turn as a durable run. Each model call is a step, and each tool
// call runs as a step with retries, so a crash or redeploy resumes the turn
// instead of losing it. The model can take as many steps as maxSteps allows.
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
      // Only the tools the model needs for this step: always-on tools, plus any it has loaded
      // with findTools. Sending every tool breaks the gateway's 128-tool limit for owners
      // with apps connected.
      return {
        ...poolPrepareStep(tools)({ messages }),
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
    // Invalid tool input is repaired inside a step (see repair-step.ts), the same
    // safe fixes as on the standard path.
    repairToolCall: repairDurableToolCall,
    // Purchases wait for the user. The run stops at the request, and the answer
    // comes back as a new turn (see the chat route).
    stopWhen: [
      isStepCount(input.maxSteps),
      hasToolCall("askQuestionnaire"),
      stallStopWhen(),
    ],
    // Trace the durable turn. Inputs and outputs stay off so a gateway error
    // object is not written into workflow state; the catch below stores text.
    telemetry: {
      functionId: "durable-chat-turn",
      isEnabled: true,
      recordInputs: false,
      recordOutputs: false,
    },
    toolApproval: durableToolApprovalRules(
      input.context.userId,
      input.manifest.map((entry) => entry.name),
      input.context.chatId,
      latestUserText(input.messages)
    ),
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
    turnId: input.turnId,
  });
}
