import { claimCall } from "@/lib/voice/bridge";
import { readBridgeBody, stringField } from "@/lib/voice/bridge-request";

// The voice bridge calls this when a call's media stream opens. It returns the call's
// configuration once. A second claim, or a call that is closed or too old, gets a 404.
export async function POST(request: Request) {
  const parsed = await readBridgeBody(request);
  if ("error" in parsed) {
    return parsed.error;
  }
  const callId = stringField(parsed.body, "callId");
  if (!callId) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const result = await claimCall(callId);
  if (!result) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json(result);
}
