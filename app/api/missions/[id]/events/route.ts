import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { getMission, listMissionEvents } from "@/lib/missions/store";

// The next page of the timeline, older than `before`.
export async function GET(
  request: Request,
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
  const url = new URL(request.url);
  const beforeRaw = url.searchParams.get("before");
  const before = beforeRaw ? new Date(beforeRaw) : undefined;
  if (before && Number.isNaN(before.getTime())) {
    return Response.json({ error: "invalid cursor" }, { status: 400 });
  }
  const page = await listMissionEvents(id, { before });
  return Response.json(page);
}
