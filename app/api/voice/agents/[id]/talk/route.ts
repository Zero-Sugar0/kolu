import { mintDeepgramToken } from "@/lib/deepgram/grant";
import { withBusiness } from "@/lib/voice/agent-config";
import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { buildCallConfig } from "@/lib/voice/prompt";
import { getAgent } from "@/lib/voice/store";
import { buildTalkSettings, TALK_URL } from "@/lib/voice/talk";

// Starts a live talk test with one of the owner's agents. Returns the agent's own call
// configuration with no tools, and a short-lived token for the browser. The API key
// never leaves the server.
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
  const config = buildCallConfig(await withBusiness(agent, userId), {
    callerNumber: "",
    now: new Date(),
  });
  const grant = await mintDeepgramToken("talk");
  if ("error" in grant) {
    return Response.json({ error: grant.error }, { status: grant.status });
  }
  return Response.json(
    {
      settings: buildTalkSettings(config),
      token: grant.token,
      url: TALK_URL,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
