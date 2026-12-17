import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { listPendingApprovals } from "@/lib/missions/store";

export async function GET() {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({
    approvals: await listPendingApprovals(session.user.id),
  });
}
