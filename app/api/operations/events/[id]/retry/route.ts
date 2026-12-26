import { eq } from "drizzle-orm";
import { parseComposioTriggerMessage } from "@/lib/agent-events/parse";
import { queueTriggerEvent } from "@/lib/agent-events/service";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";
import { retryTriggerEvent } from "@/lib/operations/summary";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  const forbidden = requireOperationsManager(gate.actor);
  if (forbidden) {
    return forbidden;
  }
  const { id } = await params;
  const retried = await retryTriggerEvent(gate.actor.userId, id);
  if (!retried) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const parsed = parseComposioTriggerMessage(retried.payload);
  if (parsed) {
    await db
      .update(composioTriggerEvent)
      .set({ status: "pending", updatedAt: new Date() })
      .where(eq(composioTriggerEvent.id, id));
    await queueTriggerEvent(parsed);
  }
  return Response.json({ event: retried });
}
