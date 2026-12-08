import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";

// Mints a short-lived Deepgram token for the browser. The API key stays here on
// the server. A token is only needed at the WebSocket handshake, and 30 seconds
// is enough for the handshake.
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to use voice input." },
      { status: 401 }
    );
  }

  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Voice input is not set up yet." },
      { status: 503 }
    );
  }

  try {
    const response = await fetch("https://api.deepgram.com/v1/auth/grant", {
      body: JSON.stringify({ ttl_seconds: 30 }),
      headers: {
        Authorization: `Token ${key}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(8000),
    });
    const data = (await response.json().catch(() => null)) as {
      access_token?: string;
    } | null;
    if (!(response.ok && data?.access_token)) {
      return NextResponse.json(
        { error: "Could not start transcription." },
        { status: 502 }
      );
    }
    return NextResponse.json(
      { token: data.access_token },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not start transcription." },
      { status: 502 }
    );
  }
}
