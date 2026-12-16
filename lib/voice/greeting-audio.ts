import "server-only";

import { get, put } from "@vercel/blob";
import {
  greetingPathname,
  greetingSpeakRequest,
  greetingText,
} from "@/lib/voice/greeting-preview";

// The audio for an agent's opening line in its voice. The first request asks Deepgram and keeps the
// MP3 in the private blob store; later requests for the same voice and text read that file.
export async function getGreetingAudio(
  voice: string,
  greeting: string
): Promise<{ body: ReadableStream | ArrayBuffer; cached: boolean }> {
  const text = greetingText(greeting);
  const pathname = greetingPathname(voice, text);
  try {
    const stored = await get(pathname, { access: "private" });
    if (stored?.statusCode === 200) {
      return { body: stored.stream, cached: true };
    }
  } catch {
    // Not stored yet. Create it below.
  }

  const { body, url } = greetingSpeakRequest(voice, text);
  const response = await fetch(url, {
    body,
    headers: {
      Authorization: `Token ${process.env.DEEPGRAM_API_KEY ?? ""}`,
      "Content-Type": "application/json",
    },
    method: "POST",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    // Log the status only. Never log the key or the request headers.
    console.error("[voice-greeting] Deepgram returned", response.status, voice);
    throw new Error("greeting-unavailable");
  }

  const audio = await response.arrayBuffer();
  try {
    await put(pathname, audio, {
      access: "private",
      allowOverwrite: true,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
      contentType: "audio/mpeg",
    });
  } catch (error) {
    console.error("[voice-greeting] could not cache the greeting", error);
  }
  return { body: audio, cached: false };
}
