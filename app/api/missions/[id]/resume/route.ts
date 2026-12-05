import { auth } from "@/app/(auth)/auth";
import { resumeMission } from "@/lib/missions/service";
import { getMission } from "@/lib/missions/store";

export async function POST(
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
  const result = await resumeMission(id);
  return result.ok
    ? Response.json(result)
    : Response.json({ error: result.reason }, { status: 409 });
}
