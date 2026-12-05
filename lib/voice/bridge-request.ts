import "server-only";

import { verifyBridgeRequest } from "@/lib/voice/bridge-auth";
import { requireEnv } from "@/lib/voice/env";

// Reads a request from the voice bridge. Refuses it unless the signature and
// timestamp are valid, so only the bridge can call these routes.
export async function readBridgeBody(
  request: Request
): Promise<{ body: Record<string, unknown> } | { error: Response }> {
  const raw = await request.text();
  const valid = verifyBridgeRequest({
    body: raw,
    now: Date.now(),
    secret: requireEnv("VOICE_BRIDGE_SECRET"),
    signature: request.headers.get("x-voice-signature"),
    timestamp: request.headers.get("x-voice-timestamp"),
  });
  if (!valid) {
    return { error: Response.json({ error: "forbidden" }, { status: 403 }) };
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      throw new Error("not an object");
    }
    return { body: parsed as Record<string, unknown> };
  } catch {
    return { error: Response.json({ error: "bad request" }, { status: 400 }) };
  }
}

export function stringField(body: Record<string, unknown>, key: string) {
  const value = body[key];
  return typeof value === "string" ? value : undefined;
}
