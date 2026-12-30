import { WorkflowAgent } from "@ai-sdk/workflow";
import { isStepCount, type ToolSet } from "ai";
import { EVENT_INSTRUCTIONS } from "@/lib/agent-events/instructions";
import { EVENT_MAX_STEPS } from "@/lib/ai/budgets";
import { stallStopWhen } from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { poolPrepareStep, withToolFinder } from "@/lib/ai/tool-pool";
import { frameUntrusted } from "@/lib/missions/prompt-frame";
import { loadAgentContextStep } from "@/lib/workflows/agent-context-step";
import { creditCheckStep } from "@/lib/workflows/credit-steps";
import { routeSkillStep } from "@/lib/workflows/decision-steps";
import {
  finishEventStep,
  handoffUnfinishedEventStep,
  notifyStoppedEventStep,
  resolveEventToolManifestStep,
  runEventToolStep,
  wakeMissionsStep,
} from "@/lib/workflows/event-tool-steps";
import { skillInstructionsStep } from "@/lib/workflows/skill-steps";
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
  const skills = await skillInstructionsStep();
  const routedSkill = await routeSkillStep({
    chatId: input.chatId,
    task: `${input.triggerSlug}\n${input.eventJson}`,
    userId: input.userId,
  });
  const modelId = unattendedModelId();

  let reply: string;
  try {
    const manifest = await resolveEventToolManifestStep({
      chatId: input.chatId,
      userId: input.userId,
    });
    const tools: ToolSet = withToolFinder({
      ...bridgeToolManifest(manifest, (args) =>
        runEventToolStep({
          ...args,
          chatId: input.chatId,
          userId: input.userId,
          userRequest: `${input.triggerSlug}\n${input.eventJson}`.slice(
            0,
            4000
          ),
        })
      ),
    });

    const agent = new WorkflowAgent({
      includeMessagesInToolExecution: false,
      instructions: `${EVENT_INSTRUCTIONS}\n\n${skills}\n\n${agentContext}${routedSkill ? `\n\n${routedSkill}` : ""}\n\nTrigger: ${input.source} (${input.triggerSlug})`,
      model: modelId,
      // Each model step takes credits from the plan, as a chat turn does. A step that finds none stops
      // the run, and the owner is told (see the catch below).
      prepareStep: async ({ messages }) => {
        await creditCheckStep({
          modelId,
          userId: input.userId,
          userType: "regular",
        });
        return poolPrepareStep(tools)({ messages });
      },
      stopWhen: [isStepCount(EVENT_MAX_STEPS), stallStopWhen()],
      telemetry: {
        functionId: "durable-event-turn",
        isEnabled: true,
        recordInputs: false,
        recordOutputs: false,
      },
      tools,
    });
    const result = await agent.generate({
      messages: [
        {
          content: `Handle this ${input.triggerSlug} event now.\n\n${frameUntrusted("Event data", input.eventJson)}`,
          role: "user",
        },
      ],
    });
    reply =
      result.text.trim() ||
      "The event was handled. There was no written report.";
    if (result.steps.length >= EVENT_MAX_STEPS) {
      reply = await handoffUnfinishedEventStep({
        chatId: input.chatId,
        eventId: input.eventId,
        reply,
        triggerSlug: input.triggerSlug,
        userId: input.userId,
      });
    }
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
