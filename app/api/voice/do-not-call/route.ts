import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { doNotCallSchema } from "@/lib/voice/schemas";
import { addDoNotCall, listDoNotCall } from "@/lib/voice/store";

export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json({ items: await listDoNotCall(userId) });
}

// Adds a number the business must never call. Callers who say "stop calling"
// should be added here, by the owner.
export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = doNotCallSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput("Use a full number starting with +");
  }
  await addDoNotCall(userId, parsed.data.e164);
  return Response.json({ ok: true }, { status: 201 });
}
