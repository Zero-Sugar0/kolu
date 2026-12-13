import { currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { getAgent, getCall } from "@/lib/voice/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const call = await getCall(userId, (await params).id);
  if (!call) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const agent = call.agentId ? await getAgent(userId, call.agentId) : undefined;
  return Response.json({
    agentName: agent?.name ?? null,
    call: {
      durationSeconds: call.durationSeconds,
      endedReason: call.endedReason,
      messages: call.messages,
      status: call.status,
      transcript: call.transcript,
    },
    direction: call.direction,
    fromNumber: call.fromNumber,
    id: call.id,
    startedAt: call.startedAt,
    toNumber: call.toNumber,
  });
}
