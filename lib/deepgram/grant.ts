import "server-only";

// Mints a short-lived Deepgram token for the browser. The API key stays on the server.
// A token only has to be valid at the WebSocket handshake, so 30 seconds is enough.
export type GrantResult = { token: string } | { error: string; status: number };

export async function mintDeepgramToken(logTag: string): Promise<GrantResult> {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) {
    return { error: "Voice input is not set up yet.", status: 503 };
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
    } | null;
    if (!(response.ok && data?.access_token)) {
      // Log what Deepgram said, never the key.
      console.error(`[${logTag}] Deepgram grant failed`, {
        errCode: data?.err_code ?? null,
        status: response.status,
      });
      return {
        error: "Could not start the live test. Try again in a moment.",
        status: 502,
      };
    }
    return { token: data.access_token };
  } catch (error) {
    console.error(`[${logTag}] Deepgram grant request threw`, {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      error: "Could not start the live test. Try again in a moment.",
      status: 502,
    };
  }
}
