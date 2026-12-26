import { z } from "zod";
import { listEventFilters, saveEventFilter } from "@/lib/agent-events/filters";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";

const bodySchema = z.object({
  enabled: z.boolean(),
  rules: z.object({
    exclude: z.record(z.string(), z.string()).optional(),
    include: z.record(z.string(), z.string()).optional(),
  }),
  triggerSlug: z.string().min(1).max(200),
});

export async function GET() {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  return Response.json({ filters: await listEventFilters(gate.actor.userId) });
}

export async function POST(request: Request) {
  const gate = await requireOperationsActor();
  if (gate.error) {
    return gate.error;
  }
  const forbidden = requireOperationsManager(gate.actor);
  if (forbidden) {
    return forbidden;
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid filter" }, { status: 400 });
  }
  const filter = await saveEventFilter({
    ...parsed.data,
    userId: gate.actor.userId,
  });
  return Response.json({ filter });
}
