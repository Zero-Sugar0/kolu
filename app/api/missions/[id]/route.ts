import { auth } from "@/app/(auth)/auth";
import { memberUserId } from "@/lib/auth/member-access";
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
  const userId = memberUserId(session);
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const mission = await getMission(id);
  if (!mission || mission.userId !== userId) {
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
