import { z } from "zod";
import { updatePlanStep } from "@/lib/business/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const patchSchema = z.object({
  status: z.enum(["pending", "in_progress", "done", "skipped"]),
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
    return badInput("That step could not be found.");
  }
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput("Check the step status.");
  }
  const updated = await updatePlanStep({
    status: parsed.data.status,
    stepId: id,
    userId,
  });
  if (!updated) {
    return Response.json({ error: "Step not found." }, { status: 404 });
  }
  return Response.json({ step: updated });
}
