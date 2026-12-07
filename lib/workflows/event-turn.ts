import { WorkflowAgent } from "@ai-sdk/workflow";
import { isStepCount } from "ai";
import { EVENT_INSTRUCTIONS } from "@/lib/agent-events/instructions";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { loadAgentContextStep } from "@/lib/workflows/agent-context-step";
import {
  finishEventStep,
  resolveEventToolManifestStep,
  runEventToolStep,
  wakeMissionsStep,
} from "@/lib/workflows/event-tool-steps";
import { bridgeToolManifest } from "@/lib/workflows/tool-bridge";

export type EventTurnInput = {
  chatId: string;
  data: unknown;
  eventId: string;
  eventJson: string;
  source: string;
  triggerSlug: string;
  userId: string;
};

const MAX_STEPS = 25;

// One trigger event as a durable run, the same way a chat turn is. Each model
// call and each tool call is a step with retries, so a crash or redeploy resumes
// the run instead of losing it. The run is not limited by one request's time.
export async function durableEventTurn(input: EventTurnInput) {
  "use workflow";

  // Missions waiting for this event are woken first, so their next cycle sees it.
  await wakeMissionsStep({
    data: input.data,
    triggerSlug: input.triggerSlug,
    userId: input.userId,
  });

  const agentContext = await loadAgentContextStep(input.userId);

  let reply: string;
  try {
    const manifest = await resolveEventToolManifestStep({
      chatId: input.chatId,
      userId: input.userId,
    });
    const tools = bridgeToolManifest(manifest, (args) =>
      runEventToolStep({
        chatId: input.chatId,
        userId: input.userId,
        ...args,
      })
    );

    const agent = new WorkflowAgent({
      includeMessagesInToolExecution: false,
      instructions: `${EVENT_INSTRUCTIONS}\n\n${agentContext}\n\nTrigger: ${input.source} (${input.triggerSlug})\nEvent data:\n${input.eventJson}`,
      model: DEFAULT_CHAT_MODEL,
      prepareStep: () => ({ activeTools: Object.keys(tools) }),
      stopWhen: isStepCount(MAX_STEPS),
      telemetry: { isEnabled: false },
      tools,
    });
    const result = await agent.generate({
      messages: [
        {
          content: `Handle this ${input.triggerSlug} event now.`,
          role: "user",
        },
      ],
    });
    reply =
      result.text.trim() ||
      "The event was handled. There was no written report.";
  } catch (error) {
    await finishEventStep({
      chatId: input.chatId,
      error:
        error instanceof Error ? error.message.slice(0, 2000) : "Unknown error",
      eventId: input.eventId,
      triggerSlug: input.triggerSlug,
      userId: input.userId,
    });
    return { status: "failed" as const };
  }

  await finishEventStep({
    chatId: input.chatId,
    eventId: input.eventId,
    reply,
    triggerSlug: input.triggerSlug,
    userId: input.userId,
  });
  return { status: "processed" as const };
}
