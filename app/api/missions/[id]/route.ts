import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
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
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const mission = await getMission(id);
  if (!mission || mission.userId !== session.user.id) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const page = await listMissionEvents(id);
  return Response.json({
    approvals: await listMissionApprovals(id),
    events: page.events,
    mission,
    nextBefore: page.nextBefore,
  });
}
