import { currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { listAgents, listCalls, listPhoneNumbers } from "@/lib/voice/store";

export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const [calls, agents, numbers] = await Promise.all([
    listCalls(userId),
    listAgents(userId),
    listPhoneNumbers(userId),
  ]);
  const agentNames = new Map(agents.map((agent) => [agent.id, agent.name]));
  const numberLabels = new Map(
    numbers.map((number) => [number.id, number.e164])
  );
  return Response.json({
    calls: calls.map((call) => ({
      agentName: call.agentId ? (agentNames.get(call.agentId) ?? null) : null,
      direction: call.direction,
      durationSeconds: call.durationSeconds,
      endedReason: call.endedReason,
      fromNumber: call.fromNumber,
      id: call.id,
      messageCount: call.messages.length,
      numberLabel: call.phoneNumberId
        ? (numberLabels.get(call.phoneNumberId) ?? null)
        : null,
      purpose: call.purpose,
      startedAt: call.startedAt,
      status: call.status,
      toNumber: call.toNumber,
      turnCount: call.transcript.length,
    })),
  });
}
