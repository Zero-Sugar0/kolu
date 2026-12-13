import { getRun } from "workflow/api";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { getChatById, getLatestStream } from "@/lib/db/queries";

// Reports the status of the chat's latest durable run, so a turn that looks
// stuck can be checked. It returns no reply text, only the run's state.
export async function GET(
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
  if (!latest?.runId) {
    return Response.json({ runId: null, status: "none" });
  }
  try {
    const status = await getRun(latest.runId).status;
    return Response.json({ runId: latest.runId, status });
  } catch {
    return Response.json({ runId: latest.runId, status: "unknown" });
  }
}
