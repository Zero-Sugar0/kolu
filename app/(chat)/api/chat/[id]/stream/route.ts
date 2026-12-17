import { createUIMessageStreamResponse } from "ai";
import { getRun } from "workflow/api";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { getChatById, getLatestStream } from "@/lib/db/queries";
import { createChatChunkTransform } from "@/lib/workflows/chat-chunks";
import { getStreamContext } from "../../route";

const noStream = () => new Response(null, { status: 204 });

export async function GET(
  request: Request,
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

  try {
    const latest = await getLatestStream({ chatId: id });

    if (!latest) {
      return noStream();
    }

    // A durable turn: its workflow run holds the whole stream, from the start.
    if (latest.runId) {
      // The browser asks for the chunks after the ones it already has.
      const startIndex = Number(
        new URL(request.url).searchParams.get("startIndex") ?? "0"
      );
      if (!Number.isSafeInteger(startIndex) || startIndex < 0) {
        return Response.json(
          { error: "startIndex must be a non-negative safe integer" },
          { status: 400 }
        );
      }
      const run = getRun(latest.runId);
      return createUIMessageStreamResponse({
        stream: run
          .getReadable()
          .pipeThrough(createChatChunkTransform({ uiStartIndex: startIndex })),
      });
    }

    const streamContext = getStreamContext();
    if (!streamContext) {
      return noStream();
    }

    const resumedStream = await streamContext.resumeExistingStream(latest.id);

    return resumedStream ? new Response(resumedStream) : noStream();
  } catch (error) {
    console.error("[chat] could not resume persisted stream", {
      chatId: id,
      error,
    });
    return noStream();
  }
}
