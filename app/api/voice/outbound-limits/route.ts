import { currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { outboundLimits } from "@/lib/voice/service";

// The caps and calling window the Calls page shows before a call is placed.
export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json(await outboundLimits(userId));
}
