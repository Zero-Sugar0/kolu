import { z } from "zod";
import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";
import {
  appStatus,
  cleanupTestRows,
  placeTestCall,
  testCallEnabled,
} from "@/lib/voice/test-call";

// Temporary: works only while VOICE_TEST_CALL_ENABLED is "true".
const bodySchema = z.object({
  from: z.string().min(1).max(20),
  to: z.string().min(1).max(20),
});

export async function GET() {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const enabled = testCallEnabled();
  if (!enabled) {
    return Response.json({ enabled: false });
  }
  return Response.json({ apps: await appStatus(userId), enabled: true });
}

export async function POST(request: Request) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput("Enter both numbers");
  }
  try {
    const result = await placeTestCall(userId, {
      from: parsed.data.from.replace(/\s+/g, ""),
      to: parsed.data.to.replace(/\s+/g, ""),
    });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "The test call failed.",
      },
      { status: 422 }
    );
  }
}

// Removes the temporary rows by hand, if a call never reported its end.
export async function DELETE() {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  await cleanupTestRows(userId);
  return Response.json({ removed: true });
}
