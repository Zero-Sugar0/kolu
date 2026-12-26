import { Receiver } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { z } from "zod";
import { MAX_EVENT_ATTEMPTS } from "@/lib/agent-events/service";
import { resolveProactiveChatId } from "@/lib/agent-events/target";
import { AUTOMATIONS_PER_MONTH } from "@/lib/billing/allowances";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { composioTriggerEvent } from "@/lib/db/schema";
import { triageEvent } from "@/lib/decisions/event-triage";
import { notifyOwnerNow } from "@/lib/owner/notify";
import { releaseMonthlyUnit, reserveMonthlyUnit } from "@/lib/usage/quota";
import { limitNotice } from "@/lib/workflows/event-notice";
import { durableEventTurn } from "@/lib/workflows/event-turn";

const AUTOMATION_LIMIT_REACHED =
  "This month's automations are used up, so this event did not start a run. Nothing was charged. The owner can see automations on the usage page.";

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

  // A unit is held from the moment this run is reserved until it has started. It is given back if
  // the run does not start, so a failure or an already-running event does not use up an automation.
  let reservationId: string | null = null;
  try {
    const plan = await entitledPlanFor(claimed.userId);
    if (!plan) {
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
    const source =
      (claimed.payload as { metadata?: { toolkit_slug?: string } }).metadata
        ?.toolkit_slug ?? "an app";
    const payload = claimed.payload as {
      metadata?: { toolkit_slug?: string };
      data?: unknown;
    };
    const triage = await triageEvent({
      payload: payload.data ?? claimed.payload,
      source,
      triggerSlug: claimed.triggerSlug,
      userId: claimed.userId,
    });
    if (triage.skip) {
      await db
        .update(composioTriggerEvent)
        .set({
          result: triage.reason,
          status: "halted",
          updatedAt: new Date(),
        })
        .where(eq(composioTriggerEvent.id, eventId));
      return Response.json({ reason: triage.reason, skipped: "triage" });
    }
    const reserved = await reserveMonthlyUnit({
      kind: "automation",
      limit: AUTOMATIONS_PER_MONTH[plan],
      refusal: AUTOMATION_LIMIT_REACHED,
      userId: claimed.userId,
    });
    if (!reserved.ok) {
      await db
        .update(composioTriggerEvent)
        .set({
          attempts: MAX_EVENT_ATTEMPTS,
          error: reserved.error,
          status: "failed",
          updatedAt: new Date(),
        })
        .where(eq(composioTriggerEvent.id, eventId));
      await notifyOwnerNow({
        text: limitNotice(source),
        userId: claimed.userId,
      }).catch(() => undefined);
      return Response.json({ skipped: "automation limit" });
    }
    reservationId = reserved.id;
    const chatId = await resolveProactiveChatId(claimed.userId);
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
          source,
          triggerSlug: claimed.triggerSlug,
          userId: claimed.userId,
        },
      ],
      { experimental_hook: { token: `composio-event:${eventId}` } }
    );
    reservationId = null;
    await db
      .update(composioTriggerEvent)
      .set({ chatId, error: null, updatedAt: new Date() })
      .where(eq(composioTriggerEvent.id, eventId));
    return Response.json({ ok: true, runId: run.runId });
  } catch (error) {
    if (reservationId) {
      await releaseMonthlyUnit(reservationId);
    }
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
