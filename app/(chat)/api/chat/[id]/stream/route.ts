import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { getRun } from "workflow/api";
import { auth } from "@/app/(auth)/auth";
import { getChatById, getStreamIdsByChatId } from "@/lib/db/queries";
import { getStreamContext } from "../../route";

const DURABLE_PREFIX = "durable:";

const noStream = () => new Response(null, { status: 204 });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const chat = await getChatById({ id });

  if (!chat || chat.userId !== session.user.id) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const streamIds = await getStreamIdsByChatId({ chatId: id });
    const latestStreamId = streamIds.at(-1);

    if (!latestStreamId) {
      return noStream();
    }

    // A durable turn: its workflow run holds the whole stream, from the start.
    if (latestStreamId.startsWith(DURABLE_PREFIX)) {
      const run = getRun(latestStreamId.slice(DURABLE_PREFIX.length));
      return new Response(
        run.readable.pipeThrough(createModelCallToUIChunkTransform())
      );
    }

    const streamContext = getStreamContext();
    if (!streamContext) {
      return noStream();
    }

    const resumedStream =
      await streamContext.resumeExistingStream(latestStreamId);

    return resumedStream ? new Response(resumedStream) : noStream();
  } catch (error) {
    console.error("[chat] could not resume persisted stream", {
      chatId: id,
      error,
    });
    return noStream();
  }
}
