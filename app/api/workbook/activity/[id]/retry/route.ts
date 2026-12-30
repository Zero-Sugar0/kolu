import { eq } from "drizzle-orm";
import { parseComposioTriggerMessage } from "@/lib/agent-events/parse";
import { queueTriggerEvent } from "@/lib/agent-events/service";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import { retryTriggerEvent } from "@/lib/operations/summary";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { id } = await params;
  if (!id.trim()) {
    return badInput("That event could not be found.");
  }
  const retried = await retryTriggerEvent(userId, id);
  if (!retried) {
    return Response.json({ error: "Event not found." }, { status: 404 });
  }
  const parsed = parseComposioTriggerMessage(retried.payload);
  if (parsed) {
    await db
      .update(composioTriggerEvent)
      .set({ status: "pending", updatedAt: new Date() })
      .where(eq(composioTriggerEvent.id, id));
    await queueTriggerEvent(parsed);
  }
  return Response.json({ ok: true });
}
