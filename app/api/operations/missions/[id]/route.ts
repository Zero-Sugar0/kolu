import { z } from "zod";
import {
  pauseMission,
  resumeMission,
  stopMission,
} from "@/lib/missions/service";
import { getMission } from "@/lib/missions/store";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";

const bodySchema = z.object({
  action: z.enum(["pause", "resume", "stop"]),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  const forbidden = requireOperationsManager(gate.actor);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const mission = await getMission(id);
  if (!mission || mission.userId !== gate.actor.userId) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid action" }, { status: 400 });
  }
  if (parsed.data.action === "pause") {
    return Response.json(await pauseMission(id));
  }
  if (parsed.data.action === "resume") {
    return Response.json(await resumeMission(id));
  }
  return Response.json(await stopMission(id));
}
