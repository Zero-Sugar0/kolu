import { verifyRecallWebhookRequest } from "@/lib/meetings/recall-verify";
import {
  enqueueRecallWebhook,
  processRecallEventInline,
} from "@/lib/meetings/recall-webhooks";
import { storeScreenshareFrame } from "@/lib/meetings/screenshare-store";

function recallEventName(
  raw: string,
  parsed?: Record<string, unknown>
): string {
  if (typeof parsed?.event === "string" && parsed.event) {
    return parsed.event;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === "object" &&
      "event" in value &&
      typeof value.event === "string" &&
      value.event
    ) {
      return value.event;
    }
  } catch {
    // Signature failures can still carry a readable event name.
  }
  return "unknown";
}

export async function POST(request: Request) {
  const raw = await request.text();

  try {
    verifyRecallWebhookRequest({
      headers: Object.fromEntries(request.headers.entries()),
      payload: raw,
    });
  } catch (error) {
    console.error("[recall] rejected webhook", {
      error,
      event: recallEventName(raw),
    });
    return Response.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let event: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json(
        { error: "Invalid event payload." },
        { status: 400 }
      );
    }
    event = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventId =
    request.headers.get("webhook-id") ?? request.headers.get("svix-id");

  if (!eventId) {
    return Response.json(
      { error: "Missing Recall webhook event ID." },
      { status: 400 }
    );
  }

  try {
    if (
      event.event === "transcript.data" ||
      event.event === "participant_events.chat_message"
    ) {
      await processRecallEventInline(eventId, event);
    } else if (event.event === "video_separate_png.data") {
      // Frames arrive about twice a second. Keep only the latest screenshare
      // and do not write every frame into the webhook inbox.
      await storeScreenshareFrame(event);
    } else {
      await enqueueRecallWebhook(eventId, event);
    }
    return Response.json({ received: true });
  } catch (error) {
    // Do not acknowledge an event that has not been handed to durable
    // processing. Recall can retry; the inbox primary key deduplicates it.
    console.error("[recall] failed to persist or enqueue webhook", {
      error,
      event: recallEventName(raw, event),
    });
    return Response.json(
      { error: "Webhook temporarily unavailable." },
      { status: 503 }
    );
  }
}
