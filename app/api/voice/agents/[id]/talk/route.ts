import { getUserTimeZone } from "@/lib/business/store";
import { mintDeepgramToken } from "@/lib/deepgram/grant";
import { withBusiness } from "@/lib/voice/agent-config";
import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { callFunctions } from "@/lib/voice/call-tools";
import { buildCallConfig } from "@/lib/voice/prompt";
import { getAgent, insertCall } from "@/lib/voice/store";
import { buildTalkSettings, TALK_URL } from "@/lib/voice/talk";

// Starts a live talk test with one of the owner's agents. The test is a real call
// record, so the agent's tools run against it the same way they run on a phone call.
// The browser gets the agent's configuration, its tools, and a short-lived token.
// The API key never leaves the server.
const startsByOwner = new Map<string, number[]>();
const STARTS_PER_TEN_MINUTES = 10;
const TEN_MINUTES_MS = 10 * 60_000;

function allowStart(ownerId: string, now: number): boolean {
  const recent = (startsByOwner.get(ownerId) ?? []).filter(
    (at) => now - at < TEN_MINUTES_MS
  );
  if (recent.length >= STARTS_PER_TEN_MINUTES) {
    startsByOwner.set(ownerId, recent);
    return false;
  }
  recent.push(now);
  startsByOwner.set(ownerId, recent);
  return true;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  if (!allowStart(userId, Date.now())) {
    return Response.json(
      { error: "Too many live tests. Try again in a few minutes." },
      { status: 429 }
    );
  }
  const agent = await getAgent(userId, (await params).id);
  if (!agent) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const call = await insertCall({
    agentId: agent.id,
    brief: null,
    direction: "inbound",
    fromNumber: "",
    phoneNumberId: null,
    purpose: "Talk test in the browser",
    status: "in_progress",
    toNumber: "",
    twilioSid: null,
    userId,
  });
  const withAgent = await withBusiness(agent, userId);
  const config = buildCallConfig(withAgent, {
    callerNumber: "",
    now: new Date(),
    timeZone: (await getUserTimeZone(userId)) ?? "UTC",
  });
  const provider = config.think.provider.type;
  const functions = await callFunctions(
    call,
    typeof provider === "string" ? provider : ""
  );
  const grant = await mintDeepgramToken("talk");
  if ("error" in grant) {
    return Response.json({ error: grant.error }, { status: grant.status });
  }
  return Response.json(
    {
      callId: call.id,
      settings: buildTalkSettings(config, functions),
      token: grant.token,
      url: TALK_URL,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
