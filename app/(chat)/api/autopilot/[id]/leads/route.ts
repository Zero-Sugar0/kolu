import { auth } from "@/app/(auth)/auth";
import { loadAutopilotLeads } from "@/lib/autopilot/store";
import { planDenial } from "@/lib/billing/plan-denial";

// Every lead of one autopilot, for the owner's lead table. Owner only.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const denied = await planDenial(session);
  if (denied) {
    return denied;
  }
  const { id } = await params;
  return Response.json({
    leads: await loadAutopilotLeads(session.user.id, id),
  });
}
