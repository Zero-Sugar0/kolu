import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";
import { assignNumberSchema } from "@/lib/voice/schemas";
import { releasePhoneNumber } from "@/lib/voice/service";
import { getAgent, setPhoneNumberAgent } from "@/lib/voice/store";

// Assigns the number to an agent (or unassigns it with agentId null).
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = assignNumberSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return badInput("Choose an agent or none");
  }
  if (parsed.data.agentId && !(await getAgent(userId, parsed.data.agentId))) {
    return Response.json({ error: "agent not found" }, { status: 404 });
  }
  const number = await setPhoneNumberAgent(
    userId,
    (await params).id,
    parsed.data.agentId
  );
  if (!number) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json({ number });
}

// Releases the number at Twilio and removes it from the business.
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  try {
    const released = await releasePhoneNumber(userId, (await params).id);
    if (!released) {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error(
      "[voice] release number failed",
      error instanceof Error ? error.name : "UnknownError"
    );
    return Response.json(
      { error: "The number could not be released. Try again." },
      { status: 502 }
    );
  }
}
