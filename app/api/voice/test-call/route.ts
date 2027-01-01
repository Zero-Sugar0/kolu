import { z } from "zod";
import { clientSafeErrorResponse } from "@/lib/security/client-error";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import {
  appStatus,
  cleanupTestRows,
  placeInboundTestCall,
  placeTestCall,
  testCallEnabled,
} from "@/lib/voice/test-call";

// Temporary: works only while VOICE_TEST_CALL_ENABLED is "true". "outbound" calls
// a phone the owner types in; "inbound" calls one of the owner's Yed numbers.
const bodySchema = z.object({
  // Outbound only: the agent that makes the call, and which of its apps it may use.
  agentId: z.uuid().optional(),
  appSlugs: z.array(z.string().max(100)).max(20).optional(),
  direction: z.enum(["outbound", "inbound"]).default("outbound"),
  from: z.string().min(1).max(20),
  to: z.string().min(1).max(20),
});

export async function GET() {
  const userId = await currentPlanOwner();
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
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput("Enter both numbers");
  }
  const numbers = {
    from: parsed.data.from.replace(/\s+/g, ""),
    to: parsed.data.to.replace(/\s+/g, ""),
  };
  try {
    const result =
      parsed.data.direction === "inbound"
        ? await placeInboundTestCall(userId, numbers)
        : await placeTestCall(userId, {
            ...numbers,
            agentId: parsed.data.agentId,
            appSlugs: parsed.data.appSlugs,
          });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return clientSafeErrorResponse(
      error,
      "The test call failed.",
      "voice-test-call",
      422
    );
  }
}

// Removes the temporary rows by hand, if a call never reported its end.
export async function DELETE() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  await cleanupTestRows(userId);
  return Response.json({ removed: true });
}
