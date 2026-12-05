import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { repairNumberWebhook } from "@/lib/voice/service";
import { describeVoiceError } from "@/lib/voice/twilio";

// Sets the number's inbound webhook to the bridge again.
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  try {
    const done = await repairNumberWebhook(userId, (await params).id);
    if (!done) {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[voice] webhook repair failed", describeVoiceError(error));
    return Response.json(
      { error: "The webhook could not be set. Try again." },
      { status: 502 }
    );
  }
}
