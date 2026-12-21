import { WorkflowAgent } from "@ai-sdk/workflow";
import { isStepCount, type ToolSet } from "ai";
import { EVENT_INSTRUCTIONS } from "@/lib/agent-events/instructions";
import { DEFAULT_CHAT_MODEL } from "@/lib/ai/models";
import { externalAgentTools } from "@/lib/ai/tools/agent-toolkit";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { skillInstructions } from "@/lib/skills/catalog";
import { loadAgentContextStep } from "@/lib/workflows/agent-context-step";
import { creditCheckStep } from "@/lib/workflows/credit-steps";
import {
  finishEventStep,
  notifyStoppedEventStep,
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
    const tools: ToolSet = {
      ...skillTools,
      ...externalAgentTools(input.userId),
      ...bridgeToolManifest(manifest, (args) =>
        runEventToolStep({
          chatId: input.chatId,
          userId: input.userId,
          ...args,
        })
      ),
    };

    const agent = new WorkflowAgent({
      includeMessagesInToolExecution: false,
      instructions: `${EVENT_INSTRUCTIONS}\n\n${skillInstructions()}\n\n${agentContext}\n\nTrigger: ${input.source} (${input.triggerSlug})\nEvent data:\n${input.eventJson}`,
      model: DEFAULT_CHAT_MODEL,
      // Each model step takes credits from the plan, as a chat turn does. A step that finds none stops
      // the run, and the owner is told (see the catch below).
      prepareStep: async () => {
        await creditCheckStep({
          modelId: DEFAULT_CHAT_MODEL,
          userId: input.userId,
          userType: "regular",
        });
        return { activeTools: Object.keys(tools) };
      },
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
    const message =
      error instanceof Error ? error.message.slice(0, 2000) : "Unknown error";
    await finishEventStep({
      chatId: input.chatId,
      error: message,
      eventId: input.eventId,
      triggerSlug: input.triggerSlug,
      userId: input.userId,
    });
    await notifyStoppedEventStep({
      error: message,
      source: input.source,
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
