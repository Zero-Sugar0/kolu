import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { planDenial } from "@/lib/billing/plan-denial";
import { deleteKnowledge, updateKnowledge } from "@/lib/knowledge/store";
import { clientSafeErrorResponse } from "@/lib/security/client-error";

const updateSchema = z.object({
  content: z.string().min(1).max(8000),
  tags: z.array(z.string().max(40)).max(10).optional(),
  title: z.string().min(1).max(160),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid entry" }, { status: 400 });
  }
  try {
    const entry = await updateKnowledge(
      session.user.id,
      id,
      parsed.data,
      "owner"
    );
    if (!entry) {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return Response.json({ entry });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The knowledge entry could not be saved.",
      "knowledge"
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!session?.user?.id || session.user.type === "guest") {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteKnowledge(session.user.id, id);
  return removed
    ? Response.json({ ok: true })
    : Response.json({ error: "not found" }, { status: 404 });
}
