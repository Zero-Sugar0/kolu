import { verifyRequestFromRecall } from "@/lib/meetings/recall";
import {
  enqueueRecallWebhook,
  processRecallTranscriptInline,
} from "@/lib/meetings/recall-webhooks";

export async function POST(request: Request) {
  const raw = await request.text();

  try {
    verifyRequestFromRecall({
      headers: Object.fromEntries(request.headers.entries()),
      payload: raw,
      secret:
        process.env.RECALL_SVIX_WEBHOOK_SECRET ??
        process.env.RECALL_WORKSPACE_VERIFICATION_SECRET ??
        "",
    });
  } catch (error) {
    console.error("[recall] rejected webhook", error);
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
    if (event.event === "transcript.data") {
      await processRecallTranscriptInline(eventId, event);
    } else {
      await enqueueRecallWebhook(eventId, event);
    }
    return Response.json({ received: true });
  } catch (error) {
    // Do not acknowledge an event that has not been handed to durable
    // processing. Recall can retry; the inbox primary key deduplicates it.
    console.error("[recall] failed to persist or enqueue webhook", error);
    return Response.json(
      { error: "Webhook temporarily unavailable." },
      { status: 503 }
    );
  }
}
