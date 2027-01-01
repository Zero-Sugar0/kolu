import { and, eq, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { recallWebhookEvent } from "@/lib/db/schema";
import { processCalendarWebhook } from "@/lib/meetings/calendar";
import { processRecallEvent } from "@/lib/meetings/recall";
import { verifyQStashSignature, withQStashReplay } from "@/lib/qstash/verify";

export function POST(request: Request) {
  return withQStashReplay(request, () => handleRecallWorker(request));
}

async function handleRecallWorker(request: Request) {
  const raw = await request.text();

  try {
    await verifyQStashSignature({ body: raw, request });
  } catch (error) {
    console.error("[recall] QStash signature verification failed", error);
    return Response.json(
      { error: "Invalid QStash signature." },
      { status: 401 }
    );
  }

  let eventId: string;
  try {
    const body: unknown = JSON.parse(raw);
    if (
      !body ||
      typeof body !== "object" ||
      !("eventId" in body) ||
      typeof body.eventId !== "string" ||
      !body.eventId
    ) {
      return Response.json(
        { error: "Invalid worker payload." },
        { status: 400 }
      );
    }
    ({ eventId } = body as { eventId: string });
  } catch {
    return Response.json({ error: "Invalid worker payload." }, { status: 400 });
  }

  const now = new Date();
  const staleBefore = new Date(now.getTime() - 2 * 60 * 1000);
  const [claimed] = await db
    .update(recallWebhookEvent)
    .set({
      attempts: sql`${recallWebhookEvent.attempts} + 1`,
      status: "processing",
      updatedAt: now,
    })
    .where(
      and(
        eq(recallWebhookEvent.id, eventId),
        or(
          eq(recallWebhookEvent.status, "pending"),
          eq(recallWebhookEvent.status, "queued"),
          and(
            eq(recallWebhookEvent.status, "processing"),
            lt(recallWebhookEvent.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();

  if (!claimed) {
    const [existing] = await db
      .select({ status: recallWebhookEvent.status })
      .from(recallWebhookEvent)
      .where(eq(recallWebhookEvent.id, eventId))
      .limit(1);
    if (!existing) {
      return Response.json(
        { error: "Recall event not found." },
        { status: 404 }
      );
    }
    if (existing.status === "processed") {
      return Response.json({ duplicate: true, received: true });
    }
    // A concurrent worker owns this event. A non-2xx response makes QStash
    // retry instead of silently acknowledging work still in progress.
    return Response.json(
      { error: "Event is already being processed." },
      { status: 503 }
    );
  }

  try {
    const payload = claimed.payload as Parameters<
      typeof processRecallEvent
    >[0] &
      Record<string, unknown>;
    if (
      payload.event === "calendar.sync_events" ||
      payload.event === "calendar.update"
    ) {
      await processCalendarWebhook(payload);
    } else {
      await processRecallEvent(payload, eventId);
    }
    // Debug log kept for later. This fired after every successful worker event.
    // console.info("[recall] worker processed event", {
    //   event: typeof payload.event === "string" ? payload.event : "unknown",
    //   eventId,
    // });
    await db
      .update(recallWebhookEvent)
      .set({ error: null, status: "processed", updatedAt: new Date() })
      .where(eq(recallWebhookEvent.id, eventId));
    return Response.json({ received: true });
  } catch (error) {
    console.error("[recall] durable event processing failed", {
      error,
      eventId,
    });
    await db
      .update(recallWebhookEvent)
      .set({
        error:
          error instanceof Error
            ? error.message.slice(0, 2000)
            : "Unknown error",
        status: "pending",
        updatedAt: new Date(),
      })
      .where(eq(recallWebhookEvent.id, eventId));
    return Response.json(
      { error: "Recall event processing failed." },
      { status: 500 }
    );
  }
}
