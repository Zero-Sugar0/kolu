import { z } from "zod";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";
import { retryTimer } from "@/lib/operations/summary";
import { cancelTimer } from "@/lib/timers/service";

const bodySchema = z.object({
  action: z.enum(["cancel", "retry"]),
});

export async function POST(
  request: Request,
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
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid action" }, { status: 400 });
  }
  if (parsed.data.action === "cancel") {
    const timer = await cancelTimer({ timerId: id, userId: gate.actor.userId });
    if (!timer) {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return Response.json({ timer });
  }
  const timer = await retryTimer(gate.actor.userId, id);
  if (!timer) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ timer });
}
