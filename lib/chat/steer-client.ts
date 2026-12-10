// Calls the steer routes from the app. Kept apart from the composer so the
// request shapes live in one place.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Hands a queued message to the reply that is still running. Resolves to the
// message's id once the server has queued it, or null when it did not.
export async function sendSteer(
  chatId: string,
  text: string
): Promise<string | null> {
  try {
    const response = await fetch(`${BASE_PATH}/api/chat/steer`, {
      body: JSON.stringify({ chatId, text }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (!response.ok) {
      return null;
    }
    const { id } = (await response.json()) as { id: string };
    return id;
  } catch {
    return null;
  }
}

// Takes the messages a reply did not reach. They are returned with their ids so
// the app can replace them in the chat with one new message. Null when none.
export async function drainLeftoverSteers(
  chatId: string
): Promise<{ ids: string[]; text: string } | null> {
  try {
    const response = await fetch(`${BASE_PATH}/api/chat/steer/drain`, {
      body: JSON.stringify({ chatId }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    });
    if (!response.ok) {
      return null;
    }
    const { items } = (await response.json()) as {
      items: Array<{ id: string; text: string }>;
    };
    if (items.length === 0) {
      return null;
    }
    return {
      ids: items.map((item) => item.id),
      text: items.map((item) => item.text).join("\n\n"),
    };
  } catch {
    return null;
  }
}
