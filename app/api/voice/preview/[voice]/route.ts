import { auth } from "@/app/(auth)/auth";
import { memberUserId } from "@/lib/auth/member-access";
import { planDenial } from "@/lib/billing/plan-denial";
import { VOICE_OPTIONS } from "@/lib/voice/options";
import { getVoicePreview } from "@/lib/voice/previews";

// Plays one voice's sample sentence. Only the voices in VOICE_OPTIONS are allowed,
// so nobody can make the server request an arbitrary Deepgram model.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ voice: string }> }
) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!memberUserId(session)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { voice } = await params;
  if (!VOICE_OPTIONS.some((option) => option.id === voice)) {
    return new Response("Not found", { status: 404 });
  }

  if (!process.env.DEEPGRAM_API_KEY) {
    return new Response("Voice previews are not set up yet.", { status: 503 });
  }

  try {
    const { body } = await getVoicePreview(voice);
    return new Response(body, {
      headers: {
        "Cache-Control": "private, max-age=86400",
        "Content-Type": "audio/mpeg",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("This voice preview is unavailable right now.", {
      status: 502,
    });
  }
}
