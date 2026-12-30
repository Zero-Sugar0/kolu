import "server-only";

import type { ModelMessage } from "ai";
import { eq } from "drizzle-orm";
import { start } from "workflow/api";
import { ownerTimeZone } from "@/lib/ai/agent-context";
import type { ChatToolContext } from "@/lib/ai/chat-tools";
import { unattendedModelId } from "@/lib/ai/models";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { getUserTimeZone } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { message } from "@/lib/db/schema";
import type { StoredAgentFile } from "@/lib/files/agent-files";
import { ownedPathnameFromUrl } from "@/lib/files/uploads";
import { durableChatTurn } from "@/lib/workflows/chat-turn";
import { durableChatMaxSteps } from "@/lib/workflows/durable-flag";
import { resolveToolManifestStep } from "@/lib/workflows/tool-steps";

export const NO_UPDATE_REPLY =
  "I finished that task, but have no additional update.";

export type DeliverableFile = Pick<
  StoredAgentFile,
  "mediaType" | "name" | "pathname"
>;

export type ChannelTurnInput = {
  assistantMessageId: string;
  chatId: string;
  instructions: string;
  messages: ModelMessage[];
  turnId?: string;
  userId: string;
};

export type ChannelTurn = {
  files: DeliverableFile[];
  reply: string;
};

type SavedPart = {
  filename?: unknown;
  mediaType?: unknown;
  text?: unknown;
  type?: unknown;
  url?: unknown;
};

// Stored agent files are named `<uuid>-<name>`, so the name is what follows the
// id. A part that kept its own filename wins.
function nameOf(part: SavedPart, pathname: string): string {
  if (typeof part.filename === "string" && part.filename) {
    return part.filename;
  }
  const base = pathname.split("/").pop() ?? "";
  return (
    base.replace(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/,
      ""
    ) || "file"
  );
}

// A channel turn on the durable workflow, the same one the web chat uses
// (the production default). The run saves its own reply under assistantMessageId, so the
// channel reads that saved message back instead of building it again.
export async function runDurableChannelTurn(
  input: ChannelTurnInput
): Promise<ChannelTurn> {
  if (!(await entitledPlanFor(input.userId))) {
    throw new Error("Choose a plan to use the agent.");
  }
  const context: ChatToolContext = {
    channel: true,
    chatId: input.chatId,
    includeChusky: false,
    instructions: input.instructions,
    modelId: unattendedModelId(),
    providerOptions: {},
    supportsTools: true,
    timeZone: ownerTimeZone(await getUserTimeZone(input.userId)),
    userId: input.userId,
    userType: "regular",
  };
  const manifest = await resolveToolManifestStep(context);
  const run = await start(durableChatTurn, [
    {
      assistantMessageId: input.assistantMessageId,
      context,
      instructions: input.instructions,
      manifest,
      maxSteps: durableChatMaxSteps(),
      messages: input.messages,
      modelName: unattendedModelId(),
      turnId: input.turnId,
    },
  ]);
  // Nothing reads the run's stream here, so drain it. Otherwise an unread
  // stream could hold the run back.
  run.readable.pipeTo(new WritableStream()).catch(() => undefined);
  const finished = await Promise.race([
    run.returnValue.then(() => true),
    new Promise<false>((resolve) => {
      setTimeout(() => resolve(false), 45_000);
    }),
  ]);
  if (!finished) {
    return {
      files: [],
      reply:
        "This is still running. If it needs your approval, open the same chat on the web and use the Allow card.",
    };
  }

  const [saved] = await db
    .select()
    .from(message)
    .where(eq(message.id, input.assistantMessageId))
    .limit(1);
  if (!saved) {
    throw new Error("Durable channel turn saved no reply.");
  }
  const parts = (Array.isArray(saved.parts) ? saved.parts : []) as SavedPart[];
  const text = parts
    .flatMap((part) =>
      part.type === "text" && typeof part.text === "string" ? [part.text] : []
    )
    .join("")
    .trim();

  const files: DeliverableFile[] = [];
  for (const part of parts) {
    if (part.type !== "file" || typeof part.url !== "string") {
      continue;
    }
    const pathname = ownedPathnameFromUrl(part.url, input.userId);
    if (!(pathname && typeof part.mediaType === "string")) {
      continue;
    }
    files.push({
      mediaType: part.mediaType as DeliverableFile["mediaType"],
      name: nameOf(part, pathname),
      pathname,
    });
  }

  const waitingForApproval = parts.some(
    (part) =>
      part.type === "tool-approval-request" ||
      (typeof part.type === "string" && part.type.includes("approval"))
  );
  if (waitingForApproval) {
    return {
      files,
      reply:
        "This action is waiting for your approval. Open the same chat on the web and use the Allow card.",
    };
  }

  return { files, reply: text || NO_UPDATE_REPLY };
}
