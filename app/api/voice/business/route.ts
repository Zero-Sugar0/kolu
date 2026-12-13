import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { businessInputSchema } from "@/lib/voice/schemas";
import { getBusinessFacts, saveBusinessFacts } from "@/lib/voice/store";

// The owner's business profile: shared by every agent and call.
export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json(await getBusinessFacts(userId));
}

export async function PUT(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = businessInputSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput(
      parsed.error.issues[0]?.message ?? "Check the business details"
    );
  }
  return Response.json(await saveBusinessFacts(userId, parsed.data));
}
