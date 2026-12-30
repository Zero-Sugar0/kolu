import { createHash } from "node:crypto";
import { after } from "next/server";
import { verifyRecallWebhookRequest } from "@/lib/meetings/recall-verify";
import {
  enqueueRecallWebhook,
  processRecallEventInline,
} from "@/lib/meetings/recall-webhooks";

function videoEventId(request: Request, raw: string): string {
  const headerId =
    request.headers.get("webhook-id") ?? request.headers.get("svix-id");
  if (headerId) {
    return headerId;
  }
  return `video-${createHash("sha256").update(raw).digest("hex").slice(0, 32)}`;
}

export async function POST(request: Request) {
  const raw = await request.text();
  try {
    verifyRecallWebhookRequest({
      headers: Object.fromEntries(request.headers.entries()),
      payload: raw,
    });
  } catch {
    return Response.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let event: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json({ error: "Invalid JSON." }, { status: 400 });
    }
    event = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventId = videoEventId(request, raw);
  try {
    await enqueueRecallWebhook(eventId, event);
    after(async () => {
      try {
        await processRecallEventInline(eventId, event);
      } catch (error) {
        console.error("[recall] background screenshare frame failed", error);
      }
    });
    return Response.json({ received: true });
  } catch (error) {
    console.error("[recall] failed to persist screenshare frame", error);
    return Response.json(
      { error: "Webhook temporarily unavailable." },
      { status: 503 }
    );
  }
}
