// Keeps a durable chat reply going when the connection to the server ends
// early, for example when the function hits its time limit. The browser
// reconnects to the chat's stream and asks for the chunks it has not received.
//
// The count of received chunks only includes the run's own chunks. The chat
// route also sends a few chunks of its own, and the reconnect route does not
// send them, so they are left out of the count.

export const DURABLE_RUN_HEADER = "x-workflow-run-id";

const EXTRA_CHUNK_TYPES = new Set(["data-chat-title", "data-waiting-status"]);
const MAX_RECONNECTS = 20;

type Reconnect = (startIndex: number) => Promise<Response | null>;

type ParsedEvent = { done?: boolean; type?: string };

// One server-sent event: its data lines, parsed as a UI chunk.
function parseEvent(event: string): ParsedEvent {
  const data = event
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
  if (data === "[DONE]") {
    return { done: true };
  }
  try {
    const parsed = JSON.parse(data) as { type?: unknown };
    return typeof parsed.type === "string" ? { type: parsed.type } : {};
  } catch {
    return {};
  }
}

// Passes the events of `source` through. When the source ends before a finish
// chunk, it asks `reconnect` for the rest, starting after the chunks already
// passed on. Only whole events are passed on, so a cut event is never shown.
export function resumingBody(
  source: ReadableStream<Uint8Array>,
  reconnect: Reconnect
): ReadableStream<Uint8Array> {
  let reader = source.getReader();

  return new ReadableStream<Uint8Array>({
    cancel() {
      return reader.cancel();
    },
    start(controller) {
      const encoder = new TextEncoder();
      let decoder = new TextDecoder();
      let buffer = "";
      let counted = 0;
      let reconnects = 0;
      let finished = false;

      const passWholeEvents = () => {
        for (;;) {
          const end = buffer.indexOf("\n\n");
          if (end === -1) {
            return;
          }
          const event = buffer.slice(0, end + 2);
          buffer = buffer.slice(end + 2);
          const parsed = parseEvent(event);
          if (parsed.done || parsed.type === "finish") {
            finished = true;
          }
          if (
            parsed.type !== undefined &&
            !EXTRA_CHUNK_TYPES.has(parsed.type)
          ) {
            counted += 1;
          }
          controller.enqueue(encoder.encode(event));
        }
      };

      // Reads one chunk at a time, and recurses rather than looping, so each
      // read waits for the one before it.
      const pump = async (): Promise<void> => {
        let next: ReadableStreamReadResult<Uint8Array>;
        try {
          next = await reader.read();
        } catch {
          next = { done: true, value: undefined };
        }

        if (next.done) {
          if (finished || reconnects >= MAX_RECONNECTS) {
            controller.close();
            return;
          }
          reconnects += 1;
          const response = await reconnect(counted).catch(() => null);
          if (!response?.ok || !response.body) {
            controller.close();
            return;
          }
          // A cut event is dropped: the reconnect starts at a whole event.
          reader = response.body.getReader();
          buffer = "";
          decoder = new TextDecoder();
          return pump();
        }

        buffer += decoder.decode(next.value, { stream: true });
        passWholeEvents();
        return pump();
      };

      pump().catch((error) => controller.error(error));
    },
  });
}

function chatIdFromBody(body: BodyInit | null | undefined): string | null {
  if (typeof body !== "string") {
    return null;
  }
  try {
    const parsed = JSON.parse(body) as { id?: unknown };
    return typeof parsed.id === "string" ? parsed.id : null;
  } catch {
    return null;
  }
}

// A fetch for the chat transport. Replies from a durable run are wrapped so a
// cut connection resumes from the chunk the browser has; other replies pass
// through unchanged.
export function createResumingFetch(baseFetch: typeof fetch): typeof fetch {
  return async (input, init) => {
    const response = await baseFetch(input, init);
    const chatId =
      response.headers.get(DURABLE_RUN_HEADER) === null
        ? null
        : chatIdFromBody(init?.body);
    if (!response.body || !chatId) {
      return response;
    }

    const url = typeof input === "string" ? input : input.toString();
    const streamUrl = `${url}/${encodeURIComponent(chatId)}/stream`;
    const reconnect = (startIndex: number) =>
      baseFetch(`${streamUrl}?startIndex=${startIndex}`, {
        credentials: init?.credentials,
        signal: init?.signal,
      });

    return new Response(resumingBody(response.body, reconnect), {
      headers: response.headers,
      status: response.status,
      statusText: response.statusText,
    });
  };
}
