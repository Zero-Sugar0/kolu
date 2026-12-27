import { auth } from "@/app/(auth)/auth";
import { getPlan } from "@/lib/business/store";
import { getMission, listMissionEvents } from "@/lib/missions/store";

// The state a finished mission card in the chat shows. Owner only: a mission the owner does not own
// is reported as not found. The chat card loads this once and does not poll.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const mission = await getMission(id);
  if (!mission || mission.userId !== session.user.id) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const plan = mission.planId
    ? await getPlan({ planId: mission.planId, userId: mission.userId })
    : null;
  const { events } = await listMissionEvents(id, { limit: 20 });
  return Response.json({
    cycles: mission.cycles,
    events: events.map((event) => ({
      createdAt: new Date(event.createdAt).toISOString(),
      kind: event.kind,
      summary: event.summary,
    })),
    goal: mission.goal,
    id: mission.id,
    lastError: mission.lastError ?? null,
    maxCycles:
      (mission.rules as { maxCycles?: number } | null)?.maxCycles ?? null,
    status: mission.status,
    steps: (plan?.steps ?? []).map((step) => ({
      position: step.position,
      status: step.status,
      title: step.title,
    })),
    title: mission.title,
  });
}
