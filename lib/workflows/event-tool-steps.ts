import { asSchema, type ToolSet } from "ai";
import { eq } from "drizzle-orm";
import { buildEventTools } from "@/lib/agent-events/tools";
import {
  getPreferredChannelForUser,
  postChannelUpdate,
} from "@/lib/channels/bot";
import { db, saveMessages } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import { wakeMissionsForEvent } from "@/lib/missions/wake";
import {
  settleToolOutput,
  type ToolManifestEntry,
  type ToolStepResult,
} from "@/lib/workflows/tool-bridge";

// Steps for a durable event run. Each step rebuilds the event tools from plain
// values, so no closure or client object crosses the workflow boundary. This
// mirrors the chat's tool steps, which are left as they are.

function eventTools(userId: string, chatId: string): Promise<ToolSet> {
  return buildEventTools({ chatId, userId });
}

export async function resolveEventToolManifestStep({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}): Promise<ToolManifestEntry[]> {
  "use step";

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
      return { description: description ?? "", inputSchema, name };
    })
  );
}

export async function runEventToolStep(args: {
  chatId: string;
  userId: string;
  toolName: string;
  toolCallId: string;
  input: unknown;
}): Promise<ToolStepResult> {
  "use step";

  const tools = await eventTools(args.userId, args.chatId);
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
    const raw = await tool.execute(
      input as never,
      {
        messages: [],
        toolCallId: args.toolCallId,
      } as never
    );
    return { modelOutput: null, output: await settleToolOutput(raw) };
  } catch (error) {
    return {
      modelOutput: null,
      output: {
        error: `${args.toolName} failed: ${error instanceof Error ? error.message : String(error)}`,
      },
    };
  }
}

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

  if (reply !== undefined) {
    await saveMessages({
      messages: [
        {
          attachments: [],
          chatId,
          createdAt: new Date(),
          id: crypto.randomUUID(),
          parts: [{ text: `**${triggerSlug}**\n\n${reply}`, type: "text" }],
          role: "assistant",
        },
      ],
    });
    const preferredChannel = await getPreferredChannelForUser(userId);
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
