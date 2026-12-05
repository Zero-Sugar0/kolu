import { resolveCall } from "@/lib/voice/bridge";
import { readBridgeBody, stringField } from "@/lib/voice/bridge-request";

export async function POST(request: Request) {
  const parsed = await readBridgeBody(request);
  if ("error" in parsed) {
    return parsed.error;
  }
  const { body } = parsed;
  const result = await resolveCall({
    callId: stringField(body, "callId"),
    callSid: stringField(body, "callSid"),
    from: stringField(body, "from"),
    to: stringField(body, "to"),
  });
  if (!result) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return Response.json(result);
}
