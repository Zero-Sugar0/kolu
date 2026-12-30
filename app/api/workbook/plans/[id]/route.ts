import { z } from "zod";
import { archivePlan, updatePlan } from "@/lib/business/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const patchSchema = z.object({
  objective: z.string().min(1).max(400).optional(),
  status: z.enum(["active", "completed", "archived"]).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return badInput("That plan could not be found.");
  }
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the plan");
  }
  const updated = await updatePlan({
    patch: {
      ...parsed.data,
      objective: parsed.data.objective?.trim(),
    },
    planId: id,
    userId,
  });
  if (!updated) {
    return Response.json({ error: "Plan not found." }, { status: 404 });
  }
  return Response.json({ plan: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    return badInput("That plan could not be found.");
  }
  const archived = await archivePlan({ planId: id, userId });
  if (!archived) {
    return Response.json({ error: "Plan not found." }, { status: 404 });
  }
  return Response.json({ plan: archived });
}
