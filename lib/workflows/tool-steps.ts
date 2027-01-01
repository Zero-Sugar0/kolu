import {
  asSchema,
  readUIMessageStream,
  type UIMessage,
  type UIMessageChunk,
  type UIMessageStreamWriter,
} from "ai";
import type { Session } from "next-auth";
import { getWritable } from "workflow";
import { getRun } from "workflow/api";
import { buildEventTools } from "@/lib/agent-events/tools";
import { buildChatTools, type ChatToolContext } from "@/lib/ai/chat-tools";
import { toPersistedParts } from "@/lib/ai/persisted-parts";
import { normalizeQuestionnaireInput } from "@/lib/ai/questionnaire-normalize";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import type { ChatMessage } from "@/lib/types";
import { createChatChunkTransform } from "@/lib/workflows/chat-chunks";
import { hasPersistableAssistantParts } from "@/lib/workflows/reply-parts";
import { logStepEvent, withStepErrors } from "@/lib/workflows/step-errors";
import {
  settleToolOutput,
  type ToolManifestEntry,
  type ToolStepResult,
} from "@/lib/workflows/tool-bridge";
import { runToolOnce } from "@/lib/workflows/tool-ledger";

// Steps below run with full Node.js access. Each one rebuilds the chat tools
// from the serializable context, so no closure has to cross the workflow
// boundary.

async function buildToolsForStep(
  context: ChatToolContext,
  dataStream: UIMessageStreamWriter<ChatMessage> | null
) {
  // Guests never get the Apps tools.
  const apps =
    context.supportsTools && context.userType !== "guest"
      ? await getAppsAgentTools(context.userId)
      : {};
  // Tools only read session.user, so a minimal session stands in for the
  // request's session inside a step.
  const session = {
    expires: new Date(0).toISOString(),
    user: { id: context.userId, type: context.userType },
  } as unknown as Session;
  const tools = buildChatTools({
    apps,
    context,
    dataStream: dataStream as UIMessageStreamWriter<ChatMessage>,
    session,
  });
  if (!context.channel) {
    return tools;
  }
  return {
    ...tools,
    ...(await buildEventTools({
      chatId: context.chatId,
      userId: context.userId,
    })),
  };
}

export async function resolveToolManifestStep(
  context: ChatToolContext
): Promise<ToolManifestEntry[]> {
  "use step";

  return await withStepErrors("resolveToolManifest", async () => {
    const tools = await buildToolsForStep(context, null);
    return Promise.all(
      Object.entries(tools).map(async ([name, tool]) => {
        const description =
          typeof tool.description === "function"
            ? tool.description({ context: undefined })
            : tool.description;
        // The schema is a value, a promise, or a function, so resolve it here.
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

export const DEFERRED_DELEGATE = { deferredDelegate: true } as const;

export function isDeferredDelegate(output: unknown): boolean {
  return (
    Boolean(output) &&
    typeof output === "object" &&
    (output as { deferredDelegate?: unknown }).deferredDelegate === true
  );
}

export async function runChatToolStep(args: {
  context: ChatToolContext;
  deferDelegate?: boolean;
  toolName: string;
  toolCallId: string;
  input: unknown;
}): Promise<ToolStepResult> {
  "use step";

  const writer = getWritable<UIMessageChunk>().getWriter();
  // Document tools call dataStream.write() without awaiting it, so every write
  // is kept here and finished before the writer is released.
  const pendingWrites: Promise<void>[] = [];
  try {
    const dataStream = {
      write: (chunk: UIMessageChunk) => {
        pendingWrites.push(writer.write(chunk));
      },
    } as unknown as UIMessageStreamWriter<ChatMessage>;
    const tools = await buildToolsForStep(args.context, dataStream);
    const tool = tools[args.toolName];
    if (!tool?.execute) {
      return {
        modelOutput: null,
        output: { error: `Tool ${args.toolName} is not available.` },
      };
    }

    // The workflow side sends schemas as JSON Schema only, so the original
    // zod schema checks the input here, and a bad input goes back to the model.
    const rawInput =
      args.toolName === "askQuestionnaire"
        ? normalizeQuestionnaireInput(args.input)
        : args.input;
    const checked = await asSchema(tool.inputSchema).validate?.(rawInput);
    if (checked && !checked.success) {
      return {
        modelOutput: null,
        output: {
          error: `Invalid input for ${args.toolName}: ${String(checked.error)}`,
        },
      };
    }
    const input = checked?.success ? checked.value : args.input;

    // Durable chat validates the delegate call here, then runs the department
    // across later steps. A turn that already finished delegate before this
    // change still returns the recorded tool result on replay.
    if (args.deferDelegate && args.toolName === "delegate") {
      pendingWrites.push(
        writer.write({
          output: { status: "Department work started." },
          preliminary: true,
          toolCallId: args.toolCallId,
          type: "tool-output-available",
        } as UIMessageChunk)
      );
      return { modelOutput: null, output: DEFERRED_DELEGATE };
    }

    // A tool that throws is reported to the model as its result. If the error
    // escaped the step, the workflow would retry the whole step, and a tool
    // with side effects (a saved document, a sent message) would run again.
    let output: unknown;
    try {
      // The ledger makes a mutating tool run once even if its step is replayed.
      const { execute } = tool;
      output = await runToolOnce(args.toolName, async () => {
        const raw = await execute(
          input as never,
          {
            messages: [],
            toolCallId: args.toolCallId,
          } as never
        );
        // A tool that yields progress (the sub-agents do) shows each value as
        // it comes. The last value is the result the model sees.
        return await settleToolOutput(raw, (item) => {
          pendingWrites.push(
            writer.write({
              output: item,
              preliminary: true,
              toolCallId: args.toolCallId,
              type: "tool-output-available",
            } as UIMessageChunk)
          );
        });
      });
    } catch (error) {
      return {
        modelOutput: null,
        output: {
          error: `${args.toolName} failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      };
    }
    const modelOutput = tool.toModelOutput
      ? await tool.toModelOutput({
          input: input as never,
          output: output as never,
          toolCallId: args.toolCallId,
        } as never)
      : null;
    return { modelOutput: modelOutput ?? null, output };
  } finally {
    await Promise.allSettled(pendingWrites);
    writer.releaseLock();
  }
}

// A tool step is never retried by the workflow. A retry would run the tool a
// second time, and a tool that failed already returns its error to the model.
runChatToolStep.maxRetries = 0;

// Saves the finished assistant reply. It reads the run's own stream, which
// holds every chunk the model and tools wrote, and turns it into one UI message.
type DurableReplyArgs = {
  chatId: string;
  messageId: string;
  failureText?: string;
  runId: string;
  status: "completed" | "failed" | "interrupted";
  turnId?: string;
};

export async function persistDurableReplyStep(
  args: DurableReplyArgs
): Promise<void> {
  "use step";

  await persistDurableReply(args);
}

async function replyTextFromStream(runId: string): Promise<string> {
  const chunks = getRun(runId)
    .getReadable()
    .pipeThrough(createChatChunkTransform());
  let text = "";
  for await (const chunk of chunks as unknown as AsyncIterable<UIMessageChunk>) {
    if (chunk.type === "text-delta" && "delta" in chunk) {
      text += String((chunk as { delta?: unknown }).delta ?? "");
    }
  }
  return text.trim();
}

// Kept outside the step so the cancel route can save a stopped reply, which
// never reaches the workflow's final step.
export async function persistDurableReply(
  args: DurableReplyArgs
): Promise<void> {
  const runStream = getRun(args.runId).getReadable();
  const uiChunks = runStream.pipeThrough(createChatChunkTransform());

  let reply: UIMessage | undefined;
  try {
    for await (const message of readUIMessageStream({ stream: uiChunks })) {
      reply = message;
    }
  } catch (error) {
    console.error("[chat] could not rebuild the reply stream", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      runId: args.runId,
    });
    // Keep whatever text already arrived rather than dropping the reply.
    const fallback = await replyTextFromStream(args.runId);
    if (fallback) {
      reply = {
        id: args.messageId,
        parts: [{ text: fallback, type: "text" }],
        role: "assistant",
      };
    }
  }

  const { getMessageById, upsertMessage } = await import("@/lib/db/queries");
  const {
    continuationBaseCount,
    mergeContinuationParts,
    partsBeforeContinuation,
  } = await import("@/lib/ai/continuation-parts");
  const replyParts = toPersistedParts(reply?.parts ?? []);
  const [existing] = await getMessageById({ id: args.messageId });
  const priorParts = Array.isArray(existing?.parts)
    ? toPersistedParts(existing.parts as { type: string }[])
    : [];
  const baseCount = continuationBaseCount(
    priorParts as { data?: { count?: unknown }; type?: string }[]
  );
  const mergedReplyParts =
    existing?.role === "assistant" && baseCount !== null
      ? mergeContinuationParts(partsBeforeContinuation(priorParts), replyParts)
      : replyParts;
  const hasText = mergedReplyParts.some((part) => {
    const text =
      "text" in part && typeof part.text === "string" ? part.text : "";
    return part.type === "text" && text.trim().length > 0;
  });
  // A failed reply with no text would save as an empty bubble, which vanishes
  // on refresh. Say what happened instead.
  const failureParts = [
    {
      text:
        args.failureText ??
        "The reply was interrupted before it finished. Please try again.",
      type: "text" as const,
    },
  ];
  const parts = [
    ...mergedReplyParts,
    ...(args.status !== "completed" && !hasText ? failureParts : []),
  ];

  // Approval continuations can rebuild to a message that only has stream
  // status. Saving that leaves a blank bubble, so skip it.
  if (args.status === "completed" && !hasPersistableAssistantParts(parts)) {
    logStepEvent("info", "chat.reply.skipped_empty", {
      chatId: args.chatId,
      runId: args.runId,
      status: args.status,
    });
    if (args.turnId) {
      const { releaseChatTurn } = await import("@/lib/chat/turn-lock");
      await releaseChatTurn({ chatId: args.chatId, turnId: args.turnId });
    }
    return;
  }

  logStepEvent("info", "chat.reply.saved", {
    chatId: args.chatId,
    runId: args.runId,
    status: args.status,
  });

  await upsertMessage({
    message: {
      attachments: [],
      chatId: args.chatId,
      createdAt: new Date(),
      id: args.messageId,
      parts: [
        ...parts,
        {
          data: { status: args.status },
          id: `stream-status-${args.messageId}`,
          type: "data-streamStatus",
        },
      ],
      role: "assistant",
    },
  });
  if (args.turnId) {
    const { releaseChatTurn } = await import("@/lib/chat/turn-lock");
    await releaseChatTurn({ chatId: args.chatId, turnId: args.turnId });
  }
}
