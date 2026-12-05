import { endCall } from "@/lib/voice/bridge";
import { readBridgeBody, stringField } from "@/lib/voice/bridge-request";

export async function POST(request: Request) {
  const parsed = await readBridgeBody(request);
  if ("error" in parsed) {
    return parsed.error;
  }
  const callId = stringField(parsed.body, "callId");
  if (!callId) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  await endCall({
    callId,
    durationSeconds: parsed.body.durationSeconds,
    endedReason: parsed.body.endedReason,
  });
  return Response.json({ ok: true });
}
