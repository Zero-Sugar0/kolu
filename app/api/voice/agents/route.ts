import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { agentColumns, agentInputSchema } from "@/lib/voice/schemas";
import { insertAgent, listAgents } from "@/lib/voice/store";

export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json({ agents: await listAgents(userId) });
}

export async function POST(request: Request) {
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
  const agent = await insertAgent({ ...agentColumns(parsed.data), userId });
  return Response.json({ agent }, { status: 201 });
}
