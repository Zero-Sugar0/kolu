import { z } from "zod";
import { decideMissionApproval } from "@/lib/missions/service";
import { getApproval } from "@/lib/missions/store";
import {
  requireOperationsActor,
  requireOperationsManager,
} from "@/lib/operations/access";

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().max(1000).optional(),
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
  const approval = await getApproval(id);
  if (!approval || approval.userId !== gate.actor.userId) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const parsed = decisionSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return Response.json({ error: "invalid decision" }, { status: 400 });
  }
  const decided = await decideMissionApproval({
    approvalId: id,
    decision: parsed.data.decision,
    note: parsed.data.note,
  });
  if (!decided) {
    return Response.json({ error: "already decided" }, { status: 409 });
  }
  return Response.json({ approval: decided });
}
