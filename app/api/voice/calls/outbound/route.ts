import { badInput, currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { outboundCallSchema } from "@/lib/voice/schemas";
import { startOutboundCall } from "@/lib/voice/service";

export async function POST(request: Request) {
  const userId = await currentOwner();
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
    const call = await startOutboundCall(userId, {
      agentId: parsed.data.agentId,
      numberId: parsed.data.numberId,
      to: parsed.data.to,
    });
    return Response.json({ callId: call.id }, { status: 201 });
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
