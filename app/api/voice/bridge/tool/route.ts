import { runAgentTool } from "@/lib/voice/bridge";
import { readBridgeBody, stringField } from "@/lib/voice/bridge-request";

export async function POST(request: Request) {
  const parsed = await readBridgeBody(request);
  if ("error" in parsed) {
    return parsed.error;
  }
  const { body } = parsed;
  const callId = stringField(body, "callId");
  const name = stringField(body, "name");
  if (!(callId && name)) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const result = await runAgentTool({
    arguments: stringField(body, "arguments") ?? "{}",
    callId,
    name,
  });
  return Response.json(result);
}
