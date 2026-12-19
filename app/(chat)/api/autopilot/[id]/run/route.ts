import { auth } from "@/app/(auth)/auth";
import { runAutopilotCycle } from "@/lib/autopilot/run";
import { planDenial } from "@/lib/billing/plan-denial";

// Runs one cycle of an autopilot now. It follows the same rules as the schedule: the budget applies,
// and a paused or stopped autopilot does not run. Owner only.
export const maxDuration = 300;

export async function POST(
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
  const result = await runAutopilotCycle({
    autopilotId: id,
    now: new Date(),
    userId: session.user.id,
  });
  return Response.json(result);
}
