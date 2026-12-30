import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { resolveAgentTemplateVariables } from "@/lib/agents/template-variables";
import { loadAgentTemplateVariables } from "@/lib/agents/template-vars-server";
import { getGreetingAudio } from "@/lib/voice/greeting-audio";
import { GREETING_MAX_CHARS } from "@/lib/voice/greeting-preview";
import { VOICE_OPTIONS } from "@/lib/voice/options";

// Plays an agent's opening line in its voice, while it is being written. Owner only. Only voices in
// VOICE_OPTIONS are allowed, and the text is capped, so the request cannot be used for anything else.
const bodySchema = z.object({
  greeting: z.string().max(GREETING_MAX_CHARS * 2),
  voice: z.string().max(60),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return new Response("Unauthorized", { status: 401 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return new Response("Bad request", { status: 400 });
  }
  const { greeting, voice } = parsed.data;
  if (!VOICE_OPTIONS.some((option) => option.id === voice)) {
    return new Response("Not found", { status: 404 });
  }
  if (!process.env.DEEPGRAM_API_KEY) {
    return new Response("Voice playback is not set up yet.", { status: 503 });
  }
  try {
    const spoken = resolveAgentTemplateVariables(
      greeting,
      await loadAgentTemplateVariables(session.user.id)
    );
    const { body } = await getGreetingAudio(voice, spoken);
    return new Response(body, {
      headers: {
        "Cache-Control": "private, max-age=3600",
        "Content-Type": "audio/mpeg",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("This greeting cannot be played right now.", {
      status: 502,
    });
  }
}
