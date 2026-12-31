import { after } from "next/server";
import { meetingAgentLog } from "@/lib/meetings/agent-log";
import { verifyRecallWebhookRequest } from "@/lib/meetings/recall-verify";
import {
  acceptRecallWebhook,
  processRecallEventInline,
} from "@/lib/meetings/recall-webhooks";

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

// Used only by the commented debug log below. Restore both together.
// function recallBotId(event: Record<string, unknown>): string | null {
//   const { data } = event;
//   if (!data || typeof data !== "object" || Array.isArray(data)) {
//     return null;
//   }
//   const bot = "bot" in data ? data.bot : null;
//   if (!bot || typeof bot !== "object" || Array.isArray(bot) || !("id" in bot)) {
//     return null;
//   }
//   return typeof bot.id === "string" ? bot.id : null;
// }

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

  const eventName = recallEventName(raw, event);
  // Debug log kept for later. This fired on every Recall webhook, including
  // live transcript and chat events.
  // console.info("[recall] webhook received", {
  //   botId: recallBotId(event),
  //   event: eventName,
  //   eventId,
  // });
  const agentLog = meetingAgentLog(event);
  if (
    agentLog &&
    (agentLog.level === "error" || agentLog.level === "warning")
  ) {
    console.error("[recall] voice agent event", {
      botId: agentLog.botId,
      event: agentLog.event,
      eventId,
      level: agentLog.level,
      message: agentLog.message,
    });
  }

  try {
    // Live transcript and chat are written before this response. A 200 on
    // this route then means the Meetings page can already read the line.
    // Other events are queued, and after() is only a faster path for those.
    const accepted = await acceptRecallWebhook(eventId, event);
    if (accepted.queued) {
      after(async () => {
        try {
          await processRecallEventInline(eventId, event);
        } catch (error) {
          console.error("[recall] background event failed", {
            error,
            event: eventName,
            eventId,
          });
        }
      });
    }
    return Response.json({ received: true });
  } catch (error) {
    // Do not acknowledge an event that has not been stored or queued.
    // Recall can retry; the inbox primary key deduplicates it.
    console.error("[recall] failed to persist or enqueue webhook", {
      error,
      event: eventName,
      eventId,
    });
    return Response.json(
      { error: "Webhook temporarily unavailable." },
      { status: 503 }
    );
  }
}
