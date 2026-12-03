import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { getRun } from "workflow/api";
import { auth } from "@/app/(auth)/auth";
import { getChatById, getLatestStream } from "@/lib/db/queries";
import { getStreamContext } from "../../route";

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
    const latest = await getLatestStream({ chatId: id });

    if (!latest) {
      return noStream();
    }

    // A durable turn: its workflow run holds the whole stream, from the start.
    if (latest.runId) {
      const run = getRun(latest.runId);
      return new Response(
        run.readable.pipeThrough(createModelCallToUIChunkTransform())
      );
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
