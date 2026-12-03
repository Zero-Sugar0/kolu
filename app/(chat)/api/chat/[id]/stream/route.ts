import { auth } from "@/app/(auth)/auth";
import { getChatById, getStreamIdsByChatId } from "@/lib/db/queries";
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

  const streamContext = getStreamContext();
  if (!streamContext) {
    return noStream();
  }

  try {
    const streamIds = await getStreamIdsByChatId({ chatId: id });
    const latestStreamId = streamIds.at(-1);

    if (!latestStreamId) {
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
