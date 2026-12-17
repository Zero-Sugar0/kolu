import { z } from "zod";
import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { finishCall, getCall } from "@/lib/voice/store";

// Closes a talk test's call record when the owner ends the test.
const bodySchema = z.object({ callId: z.string().uuid() });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const call = await getCall(userId, parsed.data.callId);
  if (!call || call.agentId !== (await params).id) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const seconds = Math.max(
    0,
    Math.round((Date.now() - new Date(call.createdAt).getTime()) / 1000)
  );
  await finishCall(call.id, {
    durationSeconds: seconds,
    endedReason: "talk_test_ended",
  });
  return Response.json({ ok: true });
}
