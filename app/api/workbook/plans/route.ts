import { z } from "zod";
import { createPlan } from "@/lib/business/store";
import { clientSafeErrorResponse } from "@/lib/security/client-error";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const bodySchema = z.object({
  objective: z.string().min(1).max(400),
  steps: z.array(z.string().min(1).max(200)).min(1).max(30),
});

export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the plan");
  }
  try {
    const created = await createPlan({
      objective: parsed.data.objective.trim(),
      steps: parsed.data.steps.map((step) => step.trim()),
      userId,
    });
    return Response.json(created, { status: 201 });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The plan could not be saved.",
      "workbook-plans"
    );
  }
}
