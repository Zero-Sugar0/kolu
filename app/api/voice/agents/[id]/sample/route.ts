import { resolveAgentTemplateVariables } from "@/lib/agents/template-variables";
import { loadAgentTemplateVariables } from "@/lib/agents/template-vars-server";
import {
  buildAgentSampleRequest,
  takeSampleSlot,
} from "@/lib/voice/agent-sample";
import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import { getAgent } from "@/lib/voice/store";

// Speaks one agent's greeting in its voice, so the owner can hear how it will sound.
const samplesByOwner = new Map<string, number[]>();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  if (!takeSampleSlot(userId, Date.now(), samplesByOwner)) {
    return Response.json(
      { error: "Too many samples. Wait a minute and try again." },
      { status: 429 }
    );
  }
  const agent = await getAgent(userId, (await params).id);
  if (!agent) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  if (!process.env.DEEPGRAM_API_KEY) {
    return Response.json(
      { error: "Voice samples are not set up yet." },
      { status: 503 }
    );
  }
  const { body, url } = buildAgentSampleRequest({
    greeting: resolveAgentTemplateVariables(
      agent.greeting,
      await loadAgentTemplateVariables(userId)
    ),
    voice: agent.voice,
  });
  try {
    const response = await fetch(url, {
      body,
      headers: {
        Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      // Log the status only. Never log the key or the request headers.
      console.error("[agent-sample] Deepgram returned", response.status);
      return Response.json({ error: "Sample unavailable." }, { status: 502 });
    }
    return new Response(await response.arrayBuffer(), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "audio/mpeg",
      },
    });
  } catch (error) {
    console.error(
      "[agent-sample] request failed",
      error instanceof Error ? error.message : error
    );
    return Response.json({ error: "Sample unavailable." }, { status: 502 });
  }
}
