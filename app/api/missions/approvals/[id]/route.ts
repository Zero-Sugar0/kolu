import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { decideMissionApproval } from "@/lib/missions/service";
import { getApproval } from "@/lib/missions/store";

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  note: z.string().max(1000).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const approval = await getApproval(id);
  if (!approval || approval.userId !== session.user.id) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({
    approval: {
      action: approval.action,
      decisionNote: approval.decisionNote,
      id: approval.id,
      payload: approval.payload,
      reason: approval.reason,
      status: approval.status,
      summary: approval.summary,
    },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const approval = await getApproval(id);
  if (!approval || approval.userId !== session.user.id) {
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
