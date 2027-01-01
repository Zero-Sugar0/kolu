import { saveTurns } from "@/lib/voice/bridge";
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
  const result = await saveTurns(callId, parsed.body.turns);
  return Response.json({
    ask: result.ask,
    confirmStopCalling: Boolean(result.ask),
    saved: result.saved,
  });
}
