import "server-only";

import { get, put } from "@vercel/blob";
import {
  deepgramPreviewRequest,
  previewPathname,
} from "@/lib/voice/preview-request";

// Returns the preview audio for one voice. The first request asks Deepgram for it
// and keeps the MP3 in the private blob store. Later requests, from any owner, read
// that file, so Deepgram is called once per voice.
export async function getVoicePreview(
  voice: string
): Promise<{ body: ReadableStream | ArrayBuffer; cached: boolean }> {
  const pathname = previewPathname(voice);
  try {
    const stored = await get(pathname, { access: "private" });
    if (stored?.statusCode === 200) {
      return { body: stored.stream, cached: true };
    }
  } catch {
    // Not stored yet. Fall through and create it.
  }

  const { body, url } = deepgramPreviewRequest(voice);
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
    console.error("[voice-preview] Deepgram returned", response.status, voice);
    throw new Error("preview-unavailable");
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
    // Caching is a saving, not a requirement. The listener still hears the voice.
    console.error(
      "[voice-preview] could not store preview",
      error instanceof Error ? error.message : error
    );
  }
  return { body: audio, cached: false };
}
