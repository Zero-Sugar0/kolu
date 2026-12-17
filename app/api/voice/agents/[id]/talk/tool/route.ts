import { z } from "zod";
import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { runAgentTool } from "@/lib/voice/bridge";
import { getAgent, getCall } from "@/lib/voice/store";

// Runs one tool the talk test's agent asked for. The tool runs for real, on the test's
// call record, exactly as it would on a phone call.
const bodySchema = z.object({
  arguments: z.string().max(20_000).default("{}"),
  callId: z.string().uuid(),
  name: z.string().min(1).max(64),
});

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
  const agentId = (await params).id;
  const agent = await getAgent(userId, agentId);
  const call = await getCall(userId, parsed.data.callId);
  if (!(agent && call) || call.agentId !== agentId) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const result = await runAgentTool({
    arguments: parsed.data.arguments,
    callId: call.id,
    name: parsed.data.name,
  });
  return Response.json(result);
}
