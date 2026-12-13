import { getRun } from "workflow/api";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import {
  getChatById,
  getLatestStream,
  getMessagesByChatId,
} from "@/lib/db/queries";
import { persistDurableReply } from "@/lib/workflows/tool-steps";

const STOPPED_REPLY_TEXT = "You stopped this reply before it finished.";

function isStreamingStatusPart(part: unknown): boolean {
  if (typeof part !== "object" || part === null) {
    return false;
  }
  const { data, type } = part as {
    data?: { status?: unknown };
    type?: unknown;
  };
  return type === "data-streamStatus" && data?.status === "streaming";
}

async function findStreamingReply(chatId: string) {
  const messages = await getMessagesByChatId({ id: chatId });
  const lastAssistant = [...messages]
    .reverse()
    .find((message) => message.role === "assistant");
  const parts = (lastAssistant?.parts ?? []) as unknown[];
  return parts.some(isStreamingStatusPart) ? lastAssistant : undefined;
}

// Stops the durable run of a chat. Closing the browser tab does not stop a run,
// so the Stop button calls this as well. The run ends after the step it is
// running, so the partial reply is saved here instead of by that final step.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const chat = await getChatById({ id });
  if (!chat || chat.userId !== session.user.id) {
    return new Response("Not found", { status: 404 });
  }

  const latest = await getLatestStream({ chatId: id });
  if (latest?.runId) {
    // A run that already finished cannot be cancelled. That is not an error.
    const cancelled = await getRun(latest.runId)
      .cancel({ cancelReason: "Stopped by the owner from the chat." })
      .then(
        () => true,
        () => false
      );
    const reply = cancelled ? await findStreamingReply(id) : undefined;
    if (reply) {
      await persistDurableReply({
        chatId: id,
        failureText: STOPPED_REPLY_TEXT,
        messageId: reply.id,
        runId: latest.runId,
        status: "interrupted",
      });
    }
  }
  return new Response(null, { status: 204 });
}
