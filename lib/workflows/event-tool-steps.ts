import { asSchema, type ToolSet } from "ai";
import { eq } from "drizzle-orm";
import {
  eventApprovalParts,
  isEventApproval,
} from "@/lib/agent-events/approval-cards";
import { buildEventTools } from "@/lib/agent-events/tools";
import { EVENT_MAX_STEPS } from "@/lib/ai/budgets";
import { capHandoffNote } from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { externalAgentTools } from "@/lib/ai/tools/agent-toolkit";
import {
  getPreferredChannelForUser,
  postChannelUpdate,
} from "@/lib/channels/bot";
import { db, upsertMessage } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import { startMission } from "@/lib/missions/service";
import { listStandaloneApprovals } from "@/lib/missions/store";
import { wakeMissionsForEvent } from "@/lib/missions/wake";
import { gateBackgroundTools } from "@/lib/policy/gate";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { stoppedNotice } from "@/lib/workflows/event-notice";
import { deterministicUuid } from "@/lib/workflows/ids";
import { withStepErrors } from "@/lib/workflows/step-errors";
import {
  settleToolOutput,
  type ToolManifestEntry,
  type ToolStepResult,
} from "@/lib/workflows/tool-bridge";
import { runToolOnce } from "@/lib/workflows/tool-ledger";

// Steps for a durable event run. Each step rebuilds the event tools from plain
// values, so no closure or client object crosses the workflow boundary. This
// mirrors the chat's tool steps, which are left as they are.

// The sandbox, browser, Forge and Reach tools load here, inside steps, because
// their Node-only modules cannot be imported by the workflow file itself.
// The app tools win on a name clash.
async function eventTools(
  userId: string,
  chatId: string,
  userRequest?: string | null
): Promise<ToolSet> {
  const appTools = await buildEventTools({ chatId, userId, userRequest });
  const extras = await gateBackgroundTools(externalAgentTools(userId), {
    chatId,
    surface: "event",
    userId,
    userRequest,
  });
  const { skillTools } = await import("@/lib/ai/tools/skill-tools");
  const { withSkillGate } = await import("@/lib/skills/gate");
  return withSkillGate(
    { ...skillTools, ...extras, ...appTools },
    { chatId, scope: chatId, userId }
  );
}

export async function resolveEventToolManifestStep({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}): Promise<ToolManifestEntry[]> {
  "use step";

  return await withStepErrors("resolveEventToolManifest", async () => {
    const tools = await eventTools(userId, chatId);
    return Promise.all(
      Object.entries(tools).map(async ([name, tool]) => {
        const description =
          typeof tool.description === "function"
            ? tool.description({ context: undefined })
            : tool.description;
        const rawSchema = asSchema(tool.inputSchema).jsonSchema as unknown;
        const inputSchema = (
          typeof rawSchema === "function"
            ? await (rawSchema as () => unknown)()
            : await rawSchema
        ) as Record<string, unknown>;
        return {
          clientOnly: typeof tool.execute !== "function",
          description: description ?? "",
          inputSchema,
          name,
        };
      })
    );
  });
}

export async function runEventToolStep(args: {
  chatId: string;
  userId: string;
  toolName: string;
  toolCallId: string;
  input: unknown;
  userRequest?: string | null;
}): Promise<ToolStepResult> {
  "use step";

  const tools = await eventTools(args.userId, args.chatId, args.userRequest);
  const tool = tools[args.toolName];
  if (!tool?.execute) {
    return {
      modelOutput: null,
      output: { error: `Tool ${args.toolName} is not available.` },
    };
  }

  // The workflow sends schemas as JSON Schema only, so the original schema
  // checks the input here, and a bad input goes back to the model.
  const checked = await asSchema(tool.inputSchema).validate?.(args.input);
  if (checked && !checked.success) {
    return {
      modelOutput: null,
      output: {
        error: `Invalid input for ${args.toolName}: ${String(checked.error)}`,
      },
    };
  }
  const input = checked?.success ? checked.value : args.input;

  // A tool that throws is reported to the model as its result. An error that
  // escaped the step would retry the whole step, and a tool with side effects
  // would run again.
  try {
    // The ledger makes a mutating tool run once even if its step is replayed.
    const { execute } = tool;
    const output = await runToolOnce(args.toolName, async () => {
      const raw = await execute(
        input as never,
        {
          messages: [],
          toolCallId: args.toolCallId,
        } as never
      );
      return await settleToolOutput(raw);
    });
    return { modelOutput: null, output };
  } catch (error) {
    return {
      modelOutput: null,
      output: {
        error: `${args.toolName} failed: ${error instanceof Error ? error.message : String(error)}`,
      },
    };
  }
}

// Like the chat tool step, an event tool step is never retried by the workflow.
runEventToolStep.maxRetries = 0;

// Wakes the owner's missions that are waiting for something this event carries.
// A failure here never fails the event run, so it returns no wakes instead.
export async function wakeMissionsStep({
  data,
  triggerSlug,
  userId,
}: {
  data: unknown;
  triggerSlug: string;
  userId: string;
}): Promise<string[]> {
  "use step";

  try {
    return await wakeMissionsForEvent({ data, triggerSlug, userId });
  } catch (error) {
    console.error("[agent-event] mission wake failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return [];
  }
}

// Saves the run's result: the chat message, the preferred channel, and the
// trigger row. A failed channel post never fails the run.
export async function finishEventStep({
  chatId,
  error,
  eventId,
  reply,
  triggerSlug,
  userId,
}: {
  chatId: string;
  error?: string;
  eventId: string;
  reply?: string;
  triggerSlug: string;
  userId: string;
}) {
  "use step";

  // A replayed step must not write a second message or post to the channel
  // again. The row is "processed" or "failed" once an earlier attempt finished.
  const [previous] = await db
    .select({
      createdAt: composioTriggerEvent.createdAt,
      status: composioTriggerEvent.status,
    })
    .from(composioTriggerEvent)
    .where(eq(composioTriggerEvent.id, eventId))
    .limit(1);
  const approvalParts = previous
    ? eventApprovalParts(
        (await listStandaloneApprovals(userId, previous.createdAt)).filter(
          (approval) => isEventApproval(approval, chatId)
        )
      )
    : [];
  const alreadyFinished =
    previous?.status === "processed" || previous?.status === "failed";

  if (reply !== undefined || approvalParts.length > 0) {
    await upsertMessage({
      message: {
        attachments: [],
        chatId,
        createdAt: new Date(),
        id: deterministicUuid(`event-message:${eventId}`),
        parts: [
          ...(reply === undefined
            ? []
            : [
                { text: `**${triggerSlug}**\n\n${reply}`, type: "text" },
                // The structured part lets the chat show this event as a card. The text stays for
                // search, history and the channels.
                {
                  eventId,
                  summary: reply,
                  triggerSlug,
                  type: "event-update",
                },
              ]),
          ...approvalParts,
        ] as never,
        role: "assistant",
      },
    });
  }
  if (reply !== undefined) {
    const preferredChannel = alreadyFinished
      ? null
      : await getPreferredChannelForUser(userId);
    if (preferredChannel) {
      try {
        await postChannelUpdate({
          text: `**${triggerSlug}**\n\n${reply}`,
          threadId: preferredChannel.threadId,
        });
      } catch (channelError) {
        console.error("[agent-event] preferred channel delivery failed", {
          errorName:
            channelError instanceof Error ? channelError.name : "UnknownError",
          eventId,
        });
      }
    }
  }

  await db
    .update(composioTriggerEvent)
    .set({
      chatId,
      error: error ?? null,
      result: reply ?? null,
      status: error ? "failed" : "processed",
      updatedAt: new Date(),
    })
    .where(eq(composioTriggerEvent.id, eventId));
}

// Tells the owner an automation did not finish, so a business event is not dropped without a word.
export async function notifyStoppedEventStep({
  error,
  source,
  userId,
}: {
  error: string;
  source: string;
  userId: string;
}) {
  "use step";
  await alertOwnerFailure({
    critical: true,
    source: "event",
    text: stoppedNotice(source, error),
    userId,
  });
}

// When an event run hits its step cap, checkpoint the work and start a mission
// so the rest is not silently dropped.
export async function handoffUnfinishedEventStep({
  chatId,
  eventId,
  reply,
  triggerSlug,
  userId,
}: {
  chatId: string;
  eventId: string;
  reply: string;
  triggerSlug: string;
  userId: string;
}) {
  "use step";
  const note = capHandoffNote({
    inspection: {
      remainingHint:
        "The job is unfinished. Continue from the last verified tool result.",
      stalled: false,
      stallReason: null,
      stepCount: EVENT_MAX_STEPS,
      stoppedBy: "step-cap",
    },
    surface: "event",
    text: reply,
  });
  try {
    const mission = await startMission({
      chatId,
      goal: `Finish the unfinished ${triggerSlug} event ${eventId}. Last report:\n${reply.slice(0, 1500)}`,
      modelId: unattendedModelId(),
      title: `Continue ${triggerSlug}`.slice(0, 200),
      userId,
    });
    return `${note}\nA mission was started to continue the remaining work: ${mission.title}.`;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The mission could not start.";
    return `${note}\nThe remaining work could not be handed to a mission: ${message}`;
  }
}
