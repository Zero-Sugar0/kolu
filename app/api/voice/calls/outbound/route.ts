import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { outboundCallSchema } from "@/lib/voice/schemas";
import { placeCall } from "@/lib/voice/service";

// Places an outbound call from the Calls page. The rules are applied by placeCall,
// so this route cannot skip them. A refused call is still recorded, and the
// response says why.
export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = outboundCallSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput(
      parsed.error.issues[0]?.message ?? "Check the call details"
    );
  }
  try {
    const result = await placeCall(userId, {
      agentId: parsed.data.agentId,
      brief: parsed.data.brief,
      numberId: parsed.data.numberId,
      to: parsed.data.to,
    });
    if (!result.ok) {
      return Response.json(
        { callId: result.callId, error: result.reason },
        { status: result.callId ? 422 : 404 }
      );
    }
    return Response.json({ callId: result.callId }, { status: 201 });
  } catch (error) {
    console.error(
      "[voice] outbound call failed",
      error instanceof Error ? error.name : "UnknownError"
    );
    return Response.json(
      { error: "The call could not be placed." },
      { status: 502 }
    );
  }
}
