import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { agentColumns, agentInputSchema } from "@/lib/voice/schemas";
import { getAgent, updateAgent } from "@/lib/voice/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const agent = await getAgent(userId, (await params).id);
  if (!agent) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ agent });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = agentInputSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput(
      parsed.error.issues[0]?.message ?? "Check the agent details"
    );
  }
  const agent = await updateAgent(
    userId,
    (await params).id,
    agentColumns(parsed.data)
  );
  if (!agent) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ agent });
}
