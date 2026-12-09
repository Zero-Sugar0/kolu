import { auth } from "@/app/(auth)/auth";
import { meetingAgentInputSchema } from "@/lib/meetings/agent-input";
import { insertMeetingAgent, listMeetingAgents } from "@/lib/meetings/agents";

async function ownerId(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return session.user.id;
}

export async function GET() {
  const userId = await ownerId();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return Response.json({ agents: await listMeetingAgents(userId) });
}

export async function POST(request: Request) {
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
  const agent = await insertMeetingAgent(userId, parsed.data);
  return Response.json({ agent }, { status: 201 });
}
