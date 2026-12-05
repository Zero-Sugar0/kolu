import { auth } from "@/app/(auth)/auth";
import {
  getMission,
  listMissionApprovals,
  listMissionEvents,
} from "@/lib/missions/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const mission = await getMission(id);
  if (!mission || mission.userId !== session.user.id) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({
    approvals: await listMissionApprovals(id),
    events: await listMissionEvents(id),
    mission,
  });
}
