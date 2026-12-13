import { Receiver } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { z } from "zod";
import { MAX_EVENT_ATTEMPTS } from "@/lib/agent-events/service";
import { resolveProactiveChatId } from "@/lib/agent-events/target";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import { durableEventTurn } from "@/lib/workflows/event-turn";

// The route only claims the event and starts its durable run. The run can take
// as long as it needs, and it survives a redeploy, so this request returns at
// once.
export const maxDuration = 60;

const MAX_EVENT_CHARS = 8000;
// A claimed event that has not moved for this long may be taken again. The
// durable run holds the event's hook token while it is alive, so a second start
// for the same event is refused (see HookConflictError below). The claim only
// decides who tries; the hook decides whether a run is already live.
const STALE_CLAIM_MS = 2 * 60 * 60 * 1000;

const bodySchema = z.object({ eventId: z.string().min(1) });

function getReceiver() {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!currentSigningKey || !nextSigningKey) {
    throw new Error("QStash signing keys are not configured.");
  }
  return new Receiver({ currentSigningKey, nextSigningKey });
}

async function handler(request: Request) {
  const raw = await request.text();
  const signature = request.headers.get("upstash-signature") ?? "";
  try {
    const valid = await getReceiver().verify({
      body: raw,
      signature,
      url: request.url,
    });
    if (!valid) {
      return Response.json(
        { error: "Invalid QStash signature." },
        { status: 401 }
      );
    }
  } catch {
    return Response.json(
      { error: "Invalid QStash signature." },
      { status: 401 }
    );
  }

  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    // A 200 stops QStash retrying a body that can never parse.
    return Response.json({ skipped: "invalid body" });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ skipped: "invalid body" });
  }
  const { eventId } = parsed.data;

  // Claim the event so two deliveries cannot run it twice.
  const staleBefore = new Date(Date.now() - STALE_CLAIM_MS);
  const [claimed] = await db
    .update(composioTriggerEvent)
    .set({
      attempts: sql`${composioTriggerEvent.attempts} + 1`,
      status: "processing",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(composioTriggerEvent.id, eventId),
        lt(composioTriggerEvent.attempts, MAX_EVENT_ATTEMPTS),
        or(
          eq(composioTriggerEvent.status, "pending"),
          eq(composioTriggerEvent.status, "queued"),
          eq(composioTriggerEvent.status, "failed"),
          and(
            eq(composioTriggerEvent.status, "processing"),
            lt(composioTriggerEvent.updatedAt, staleBefore)
          )
        )
      )
    )
    .returning();
  if (!claimed) {
    return Response.json({ skipped: "already handled" });
  }

  try {
    if (!(await entitledPlanFor(claimed.userId))) {
      await db
        .update(composioTriggerEvent)
        .set({
          attempts: MAX_EVENT_ATTEMPTS,
          status: "failed",
          updatedAt: new Date(),
        })
        .where(eq(composioTriggerEvent.id, eventId));
      return Response.json({ skipped: "no active plan" });
    }
    const chatId = await resolveProactiveChatId(claimed.userId);
    const payload = claimed.payload as {
      metadata?: { toolkit_slug?: string };
      data?: unknown;
    };
    const eventJson = JSON.stringify(payload.data ?? {}, null, 2).slice(
      0,
      MAX_EVENT_CHARS
    );
    const run = await start(
      durableEventTurn,
      [
        {
          chatId,
          data: payload.data ?? {},
          eventId,
          eventJson,
          source: payload.metadata?.toolkit_slug ?? "an app",
          triggerSlug: claimed.triggerSlug,
          userId: claimed.userId,
        },
      ],
      { experimental_hook: { token: `composio-event:${eventId}` } }
    );
    await db
      .update(composioTriggerEvent)
      .set({ chatId, error: null, updatedAt: new Date() })
      .where(eq(composioTriggerEvent.id, eventId));
    return Response.json({ ok: true, runId: run.runId });
  } catch (error) {
    if (error instanceof HookConflictError) {
      // A run for this event is still alive. It owns the row, so leave it.
      return Response.json({ skipped: "already running" });
    }
    const message =
      error instanceof Error ? error.message.slice(0, 2000) : "Unknown error";
    console.error("[agent-event] could not start run", { error, eventId });
    await db
      .update(composioTriggerEvent)
      .set({ error: message, status: "failed", updatedAt: new Date() })
      .where(eq(composioTriggerEvent.id, eventId));
    return Response.json(
      { error: "Event run could not start." },
      { status: 500 }
    );
  }
}

export const POST = handler;
