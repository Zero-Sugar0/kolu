import "server-only";

import { and, asc, count, eq, gte, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type VoiceCall, voiceCall } from "@/lib/db/schema";
import { decryptSecret } from "@/lib/voice/crypto";
import {
  hasCapacity,
  LIVE_WINDOW_MS,
  liveLimit,
  QUEUE_NAME,
  queueEnabled,
} from "@/lib/voice/queue-rules";
import { bridgeBaseUrl } from "@/lib/voice/service";
import { getVoiceAccount } from "@/lib/voice/store";
import { dequeueFront, findQueueSid } from "@/lib/voice/twilio";

// The waiting line. A live call holds a slot. A caller who cannot get a slot waits in a
// Twilio queue and holds no agent session. When a slot frees, the longest-waiting caller
// is moved to the front and taken as a normal inbound call.

export function queueingOn(): boolean {
  return queueEnabled(process.env.VOICE_QUEUE);
}

export function platformLimit(): number {
  return liveLimit(process.env.VOICE_LIVE_CALL_LIMIT);
}

// Calls holding a slot: in progress, or reserved for dispatch, and started recently.
export async function countLiveCalls(): Promise<number> {
  const [row] = await db
    .select({ live: count() })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.status, "in_progress"),
        gte(voiceCall.startedAt, new Date(Date.now() - LIVE_WINDOW_MS))
      )
    );
  return Number(row?.live ?? 0);
}

export async function hasFreeSlot(): Promise<boolean> {
  return hasCapacity(await countLiveCalls(), platformLimit());
}

// Waiting inbound calls, oldest first.
export function listWaitingCalls(limit = 50): Promise<VoiceCall[]> {
  return db
    .select()
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.direction, "inbound"),
        eq(voiceCall.status, "queued"),
        isNull(voiceCall.claimedAt)
      )
    )
    .orderBy(asc(voiceCall.startedAt))
    .limit(limit);
}

// Takes a waiting call for dispatch. The update matches only a call still waiting, so two
// dispatchers cannot take the same caller. The call holds a slot from here on.
async function reserveWaitingCall(callId: string): Promise<boolean> {
  const [row] = await db
    .update(voiceCall)
    .set({ status: "in_progress" })
    .where(and(eq(voiceCall.id, callId), eq(voiceCall.status, "queued")))
    .returning({ id: voiceCall.id });
  return Boolean(row);
}

async function releaseReservation(callId: string): Promise<void> {
  await db
    .update(voiceCall)
    .set({ status: "queued" })
    .where(
      and(
        eq(voiceCall.id, callId),
        inArray(voiceCall.status, ["in_progress"]),
        isNull(voiceCall.claimedAt)
      )
    );
}

// Queue SIDs, per account. A queue's SID does not change, so it is kept for a while.
const queueSids = new Map<string, { sid: string; expires: number }>();
const QUEUE_SID_TTL_MS = 60 * 60 * 1000;

async function queueSidFor(account: {
  accountSid: string;
  authToken: string;
}): Promise<string | null> {
  const cached = queueSids.get(account.accountSid);
  if (cached && cached.expires > Date.now()) {
    return cached.sid;
  }
  const sid = await findQueueSid(account, QUEUE_NAME);
  if (sid) {
    queueSids.set(account.accountSid, {
      expires: Date.now() + QUEUE_SID_TTL_MS,
      sid,
    });
  }
  return sid;
}

async function accountForUser(userId: string) {
  const account = await getVoiceAccount(userId);
  if (!account) {
    return null;
  }
  return {
    accountSid: account.twilioAccountSid,
    authToken: decryptSecret(account.twilioAuthTokenEnc),
  };
}

// Moves waiting callers to free slots, oldest first. Does nothing when the queue is off.
// Stops at the first failure, and the next call that ends or enqueues will try again.
export async function dispatchWaitingCalls(): Promise<number> {
  if (!queueingOn()) {
    return 0;
  }
  let moved = 0;
  const waiting = await listWaitingCalls();
  for (const next of waiting) {
    // biome-ignore lint/performance/noAwaitInLoops: each step changes the slot count the next one checks
    if (!(await hasFreeSlot())) {
      break;
    }
    if (!(await reserveWaitingCall(next.id))) {
      continue;
    }
    const account = await accountForUser(next.userId);
    const queueSid = account ? await queueSidFor(account) : null;
    const url = `${bridgeBaseUrl()}/twilio/voice?callId=${encodeURIComponent(next.id)}`;
    const sent = Boolean(
      account && queueSid && (await dequeueFront(account, queueSid, url))
    );
    if (!sent) {
      await releaseReservation(next.id);
      break;
    }
    moved += 1;
  }
  return moved;
}

export async function dispatchWaitingQuietly(): Promise<void> {
  try {
    await dispatchWaitingCalls();
  } catch (error) {
    console.error("[voice] queue dispatch failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }
}
