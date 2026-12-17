import { auth } from "@/app/(auth)/auth";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { meetingAgentInputSchema } from "@/lib/meetings/agent-input";
import { deleteMeetingAgent, updateMeetingAgent } from "@/lib/meetings/agents";

async function ownerId(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return (await entitledPlanFor(session.user.id)) ? session.user.id : null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await ownerId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = meetingAgentInputSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Check the agent details" },
      { status: 400 }
    );
  }
  const agent = await updateMeetingAgent(
    userId,
    (await params).id,
    parsed.data
  );
  if (!agent) {
    return Response.json({ error: "Agent not found." }, { status: 404 });
  }
  return Response.json({ agent });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await ownerId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const removed = await deleteMeetingAgent(userId, (await params).id);
  if (!removed) {
    return Response.json({ error: "Agent not found." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
