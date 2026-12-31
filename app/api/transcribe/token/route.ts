import { NextResponse } from "next/server";
import { auth } from "@/app/(auth)/auth";
import { memberUserId } from "@/lib/auth/member-access";
import { planDenial } from "@/lib/billing/plan-denial";

// Mints a short-lived Deepgram token for the browser. The API key stays here on
// the server. A token is only needed at the WebSocket handshake, and 30 seconds
// is enough for the handshake.
export async function POST() {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  if (!memberUserId(session)) {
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
      err_code?: string;
      err_msg?: string;
    } | null;
    if (!(response.ok && data?.access_token)) {
      // Log what Deepgram said, never the key. The owner sees a clear message.
      console.error("[transcribe] Deepgram grant failed", {
        errCode: data?.err_code ?? null,
        status: response.status,
      });
      const error =
        response.status === 401 || data?.err_code === "FORBIDDEN"
          ? "The Deepgram key needs Member permission to start transcription."
          : "Could not start transcription. Try again in a moment.";
      return NextResponse.json({ error }, { status: 502 });
    }
    return NextResponse.json(
      { token: data.access_token },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[transcribe] Deepgram grant request threw", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Could not start transcription. Try again in a moment." },
      { status: 502 }
    );
  }
}
