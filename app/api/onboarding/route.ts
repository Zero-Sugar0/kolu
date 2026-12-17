import { onboardingInputSchema, saveOnboarding } from "@/lib/onboarding/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

// Saves one onboarding step. Each step posts only what it changed, and a final
// post with complete: true marks the owner as onboarded.
export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = onboardingInputSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput(parsed.error.issues[0]?.message ?? "Check the details.");
  }
  await saveOnboarding(userId, parsed.data);
  return Response.json({ ok: true });
}
