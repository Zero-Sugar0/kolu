// Builds the Deepgram request that turns the sample sentence into audio for one
// voice. Pure, so tests can check it without calling Deepgram.
//
// Flux voices are served only on /v2/speak, and each model string names a voice and
// a language, for example flux-alexis-en. The same audio is used for everyone, so
// the preview is cached once per voice.

export const PREVIEW_TEXT =
  "Hello, thanks for calling. This is how I will sound when I answer the phone for your business.";

export const DEEPGRAM_SPEAK_URL = "https://api.deepgram.com/v2/speak";

export function deepgramPreviewRequest(voice: string): {
  body: string;
  url: string;
} {
  const query = new URLSearchParams({ encoding: "mp3", model: voice });
  return {
    body: JSON.stringify({ text: PREVIEW_TEXT }),
    url: `${DEEPGRAM_SPEAK_URL}?${query.toString()}`,
  };
}

// Where the cached preview lives in the private blob store. One file per voice.
export function previewPathname(voice: string): string {
  return `voice-previews/${voice}.mp3`;
}
