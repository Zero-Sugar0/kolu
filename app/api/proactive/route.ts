import { proactiveInputSchema } from "@/lib/proactive/preferences";
import {
  getProactivePreferences,
  saveProactivePreferences,
} from "@/lib/proactive/store";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json(await getProactivePreferences(userId));
}

export async function PUT(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = proactiveInputSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput(
      parsed.error.issues[0]?.message ?? "Check your schedule and try again."
    );
  }
  await saveProactivePreferences(userId, parsed.data);
  return Response.json(parsed.data);
}
