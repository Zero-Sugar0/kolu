import { auth } from "@/app/(auth)/auth";
import { listPendingApprovals } from "@/lib/missions/store";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({
    approvals: await listPendingApprovals(session.user.id),
  });
}
