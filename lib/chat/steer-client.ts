// Calls the steer routes from the app. Kept apart from the composer so the
// request shapes live in one place.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Hands a queued message to the reply that is still running. Resolves to false
// when the server did not take it.
export async function sendSteer(
  chatId: string,
  text: string
): Promise<boolean> {
  try {
    const response = await fetch(`${BASE_PATH}/api/chat/steer`, {
      body: JSON.stringify({ chatId, text }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    return response.ok;
  } catch {
    return false;
  }
}

// Takes the messages a reply did not reach, as one text. Null when there are none.
export async function drainLeftoverSteers(
  chatId: string
): Promise<string | null> {
  try {
    const response = await fetch(`${BASE_PATH}/api/chat/steer/drain`, {
      body: JSON.stringify({ chatId }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (!response.ok) {
      return null;
    }
    const { texts } = (await response.json()) as { texts: string[] };
    return texts.length > 0 ? texts.join("\n\n") : null;
  } catch {
    return null;
  }
}
