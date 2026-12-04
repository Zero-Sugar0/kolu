import { getRun } from "workflow/api";
import { auth } from "@/app/(auth)/auth";
import { getChatById, getLatestStream } from "@/lib/db/queries";

// Stops the durable run of a chat. Closing the browser tab does not stop a run,
// so the Stop button calls this as well.
export async function POST(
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

  const latest = await getLatestStream({ chatId: id });
  if (latest?.runId) {
    // A run that already finished cannot be cancelled. That is not an error.
    await getRun(latest.runId)
      .cancel()
      .catch(() => undefined);
  }
  return new Response(null, { status: 204 });
}
