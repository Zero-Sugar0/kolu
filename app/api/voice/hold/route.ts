import type { NextRequest } from "next/server";

// Twilio fetches this while a caller waits in the queue, and loops it until the caller
// is taken. It returns fixed TwiML and reads nothing from the request, so it needs no
// signature. A hold track can replace the spoken line by setting HOLD_MUSIC_URL.
const LINE =
  "All of our representatives are busy right now. You are next, and we will be with you shortly. Thank you for waiting.";

function twiml(body: string) {
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`,
    {
      headers: { "content-type": "text/xml; charset=utf-8" },
    }
  );
}

export function POST(request: NextRequest) {
  // Use HOLD_MUSIC_URL when set. Otherwise play the bundled track at public/hold-music.wav.
  const music =
    process.env.HOLD_MUSIC_URL || new URL("/hold-music.wav", request.url).href;
  if (/^https:\/\//.test(music)) {
    // The line plays once. Play with loop="0" never ends, so Twilio does not ask again.
    return twiml(`<Say>${LINE}</Say><Play loop="0">${music}</Play>`);
  }
  return twiml(`<Say>${LINE}</Say><Pause length="20"/>`);
}
