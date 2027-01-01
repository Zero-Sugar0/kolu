import "server-only";

import { and, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { createTask, getUserTimeZone, updateTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import {
  type AgentTimer,
  agentTimer,
  contact,
  interactionCommitment,
  interactionFollowup,
  missionApproval,
  task,
} from "@/lib/db/schema";
import {
  decideFollowupSend,
  saveApprovalProvenance,
} from "@/lib/followups/approval";
import {
  addBusinessDays,
  type ChaseCadence,
  type ChaseStage,
  chainDelaySeconds,
  chaseDelayDays,
  chaserDraft,
  chaseTimerIdempotencyKey,
  delaySecondsUntil,
  escalationDelayDays,
  escalationTaskTitle,
  MAX_OUTSIDE_CHASES,
  MAX_OWNER_NUDGES,
  matchExternalContact,
  nextBusinessInstant,
  nextOwnerDaytimeInstant,
  nextOwnerReminderAt,
  OWNER_REMINDER_INTERVAL_HOURS,
  ownerReminderSentRecently,
  ownerReminderText,
  ownerTimeZone,
  PRE_DUE_LEAD_MS,
  UNDATED_CHECKIN_BUSINESS_DAYS,
} from "@/lib/followups/chase-rules";
import { resolveFollowupCheckTitle } from "@/lib/followups/check-title";
import { listInteractionContacts } from "@/lib/followups/contacts";
import {
  refreshCommitmentFromLinkedWork,
  refreshFollowupLoop,
} from "@/lib/followups/loop";
import {
  contactHasRepliedSince,
  recordContactReply,
} from "@/lib/followups/reply";
import {
  connectedMailToolkit,
  type FollowupSendPayload,
  mailSendCall,
  resolveMailSendAccount,
  sendApprovedFollowup,
} from "@/lib/followups/send";
import { loadFollowupPhase3Settings } from "@/lib/followups/settings";
import {
  createApproval,
  decideApproval,
  expireApproval,
} from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";
import {
  MAX_DELAY_SECONDS,
  rescheduleFollowupTimer,
} from "@/lib/timers/service";

type ChasePayload = {
  commitmentKey: string;
  followupKey: string;
  hop: number;
  stage: ChaseStage;
  targetAt: string;
};

type ChaseAttempt = {
  blocked: boolean;
  message: string;
  sent: boolean;
  waiting: boolean;
};

function parsePayload(raw: string): ChasePayload | null {
  try {
    const value = JSON.parse(raw) as ChasePayload;
    if (
      typeof value.commitmentKey === "string" &&
      typeof value.followupKey === "string" &&
      typeof value.stage === "string" &&
      typeof value.targetAt === "string"
    ) {
      return {
        ...value,
        hop: typeof value.hop === "number" ? value.hop : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function scheduleChaseTimer(input: {
  commitmentKey: string;
  deferredAt?: Date;
  followupKey: string;
  hop?: number;
  now: Date;
  stage: ChaseStage;
  targetAt: Date;
  userId: string;
}): Promise<void> {
  const delaySeconds = delaySecondsUntil(input.targetAt, input.now);
  const chain = chainDelaySeconds(delaySeconds);
  const hop = input.hop ?? 0;
  const key = chaseTimerIdempotencyKey({
    commitmentKey: input.commitmentKey,
    deferredAt: input.deferredAt,
    followupKey: input.followupKey,
    hop,
    stage: input.stage,
    targetAt: input.targetAt,
  });
  const payload: ChasePayload = {
    commitmentKey: input.commitmentKey,
    followupKey: input.followupKey,
    hop,
    stage: input.stage,
    targetAt: input.targetAt.toISOString(),
  };
  await rescheduleFollowupTimer({
    delaySeconds: chain ?? Math.min(delaySeconds, MAX_DELAY_SECONDS),
    idempotencyKey: key,
    label: await resolveFollowupCheckTitle(input.userId, input.followupKey),
    payload: JSON.stringify(payload),
    userId: input.userId,
  });
}

export async function scheduleCommitmentChecks(input: {
  followupKey: string;
  now?: Date;
  userId: string;
}): Promise<number> {
  const now = input.now ?? new Date();
  const zone = ownerTimeZone(await getUserTimeZone(input.userId));
  const rows = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, input.userId),
        eq(interactionCommitment.followupKey, input.followupKey),
        eq(interactionCommitment.status, "open")
      )
    );
  const contacts = await listInteractionContacts(
    input.userId,
    input.followupKey
  );
  let scheduled = 0;
  for (const row of rows) {
    const matched = matchExternalContact({
      assignee: row.assignee,
      assigneeType: row.assigneeType,
      contacts,
    });
    if (matched && !row.contactId) {
      // biome-ignore lint/performance/noAwaitInLoops: each commitment is linked then scheduled
      await db
        .update(interactionCommitment)
        .set({ contactId: matched.id, updatedAt: now })
        .where(eq(interactionCommitment.id, row.id));
    }
    const ownerOwned = row.assigneeType !== "external";
    if (ownerOwned && row.chaseCount >= MAX_OWNER_NUDGES) {
      continue;
    }
    if (ownerOwned && row.lastChasedAt) {
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
        now,
        stage: row.dueAt ? "on_due" : "undated_checkin",
        targetAt: nextOwnerReminderAt(row.lastChasedAt, now, zone),
        userId: input.userId,
      });
      scheduled += 1;
      continue;
    }
    if (row.dueAt) {
      const preDue = ownerOwned
        ? nextOwnerDaytimeInstant(
            new Date(row.dueAt.getTime() - PRE_DUE_LEAD_MS),
            zone
          )
        : nextBusinessInstant(
            new Date(row.dueAt.getTime() - PRE_DUE_LEAD_MS),
            zone
          );
      const onDue = ownerOwned
        ? nextOwnerDaytimeInstant(row.dueAt, zone)
        : nextBusinessInstant(row.dueAt, zone);
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
        now,
        stage: "pre_due",
        targetAt: preDue,
        userId: input.userId,
      });
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
        now,
        stage: "on_due",
        targetAt: onDue,
        userId: input.userId,
      });
    } else {
      const checkin = ownerOwned
        ? nextOwnerDaytimeInstant(
            new Date(
              now.getTime() +
                UNDATED_CHECKIN_BUSINESS_DAYS * 24 * 60 * 60 * 1000
            ),
            zone
          )
        : addBusinessDays(now, UNDATED_CHECKIN_BUSINESS_DAYS, zone);
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
        now,
        stage: "undated_checkin",
        targetAt: checkin,
        userId: input.userId,
      });
    }
    scheduled += 1;
  }
  return scheduled;
}

async function loadCommitment(userId: string, commitmentKey: string) {
  const [row] = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, userId),
        eq(interactionCommitment.key, commitmentKey)
      )
    )
    .limit(1);
  return row ?? null;
}

async function batchOwnerReminders(userId: string, now: Date): Promise<string> {
  const open = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, userId),
        eq(interactionCommitment.status, "open"),
        inArray(interactionCommitment.assigneeType, [
          "owner",
          "yed",
          "teammate",
        ])
      )
    );
  const due: (typeof interactionCommitment.$inferSelect)[] = [];
  for (const row of open) {
    // biome-ignore lint/performance/noAwaitInLoops: each open commitment is refreshed from linked work
    await refreshCommitmentFromLinkedWork(userId, row.id, now);
  }
  const latest = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, userId),
        eq(interactionCommitment.status, "open"),
        inArray(interactionCommitment.assigneeType, [
          "owner",
          "yed",
          "teammate",
        ])
      )
    );
  for (const row of latest) {
    if (row.repliedAt) {
      continue;
    }
    if (row.chaseCount >= MAX_OWNER_NUDGES) {
      continue;
    }
    due.push(row);
  }
  if (due.length === 0) {
    return "Nothing open for the owner.";
  }
  if (due.every((row) => ownerReminderSentRecently(row.lastChasedAt, now))) {
    return "Owner reminder already sent for this window.";
  }
  if (due.every((row) => row.chaseCount >= MAX_OWNER_NUDGES)) {
    return "Owner reminder limit reached.";
  }
  // Claim the 4-hour window before sending. Each open commitment has its own
  // timer, and those timers can fire together.
  const cutoff = new Date(
    now.getTime() - OWNER_REMINDER_INTERVAL_HOURS * 60 * 60 * 1000
  );
  const claimed = await db
    .update(interactionCommitment)
    .set({
      chaseCount: sql`${interactionCommitment.chaseCount} + 1`,
      lastChasedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        inArray(
          interactionCommitment.id,
          due.map((row) => row.id)
        ),
        or(
          isNull(interactionCommitment.lastChasedAt),
          lte(interactionCommitment.lastChasedAt, cutoff)
        )
      )
    )
    .returning({ id: interactionCommitment.id });
  if (claimed.length === 0) {
    return "Owner reminder already sent for this window.";
  }
  try {
    const delivery = await notifyOwnerNow({
      text: ownerReminderText(
        due.map((row) => ({ description: row.description, dueAt: row.dueAt }))
      ),
      userId,
    });
    if (delivery.limited || delivery.delivered === "none") {
      throw new Error("Owner reminder was deferred by the notice limit.");
    }
  } catch (error) {
    const claimedIds = new Set(claimed.map((row) => row.id));
    for (const row of due) {
      if (!claimedIds.has(row.id)) {
        continue;
      }
      // biome-ignore lint/performance/noAwaitInLoops: a failed notice restores each claimed window
      await db
        .update(interactionCommitment)
        .set({
          chaseCount: row.chaseCount,
          lastChasedAt: row.lastChasedAt,
          updatedAt: now,
        })
        .where(eq(interactionCommitment.id, row.id));
    }
    throw error;
  }
  return `Reminded the owner about ${due.length} open commitment(s).`;
}

async function blockChase(input: {
  commitment: typeof interactionCommitment.$inferSelect;
  now: Date;
  reason: string;
  taskId?: string | null;
  userId: string;
}): Promise<ChaseAttempt> {
  await db
    .update(interactionCommitment)
    .set({
      blockedReason: input.reason.slice(0, 400),
      chaseStage: "blocked",
      status: "blocked",
      ...(input.taskId ? { taskId: input.taskId } : {}),
      updatedAt: input.now,
    })
    .where(eq(interactionCommitment.id, input.commitment.id));
  await refreshFollowupLoop(input.userId, input.commitment.followupKey);
  return {
    blocked: true,
    message: input.reason,
    sent: false,
    waiting: false,
  };
}

async function stopExpiredChase(input: {
  approvalId: string;
  commitment: typeof interactionCommitment.$inferSelect;
  draftBody: string;
  email: string;
  now: Date;
  userId: string;
}): Promise<ChaseAttempt> {
  const created = await createTask({
    description: input.draftBody,
    idempotencyKey: `approval:${input.approvalId}:expired`,
    title: "A follow-up approval expired".slice(0, 200),
    userId: input.userId,
  });
  return blockChase({
    commitment: input.commitment,
    now: input.now,
    reason: `The chase to ${input.email} expired, so an owner task was created.`,
    taskId: created.task.id,
    userId: input.userId,
  });
}

async function markChaseSent(input: {
  commitment: typeof interactionCommitment.$inferSelect;
  now: Date;
  userId: string;
}): Promise<void> {
  const nextCount = input.commitment.chaseCount + 1;
  await db
    .update(interactionCommitment)
    .set({
      chaseCount: nextCount,
      chaseStage: nextCount === 1 ? "chase_1" : "chase_2",
      lastChasedAt: input.now,
      updatedAt: input.now,
    })
    .where(eq(interactionCommitment.id, input.commitment.id));
  await db
    .update(interactionFollowup)
    .set({ loopStage: "chasing", updatedAt: input.now })
    .where(eq(interactionFollowup.key, input.commitment.followupKey));
}

export async function recordChaseSent(input: {
  commitmentKey: string;
  now?: Date;
  userId: string;
}): Promise<void> {
  const now = input.now ?? new Date();
  const commitment = await loadCommitment(input.userId, input.commitmentKey);
  if (commitment?.status !== "open" || commitment.repliedAt) {
    return;
  }
  if (commitment.chaseCount >= MAX_OUTSIDE_CHASES) {
    return;
  }
  await markChaseSent({ commitment, now, userId: input.userId });
  const refreshed = await loadCommitment(input.userId, input.commitmentKey);
  if (!refreshed) {
    return;
  }
  const settings = await loadFollowupPhase3Settings(input.userId);
  const zone = ownerTimeZone(await getUserTimeZone(input.userId));
  await scheduleNextChase({
    cadence: settings.followupChaseCadence,
    commitment: refreshed,
    now,
    stage: refreshed.chaseCount === 1 ? "chase_1" : "chase_2",
    userId: input.userId,
    zone,
  });
}

async function chaseOutsideParty(input: {
  cadence: ChaseCadence;
  commitment: typeof interactionCommitment.$inferSelect;
  now: Date;
  userId: string;
  zone: string;
}): Promise<ChaseAttempt> {
  const settings = await loadFollowupPhase3Settings(input.userId);
  if (!settings.followupChasersEnabled) {
    return {
      blocked: false,
      message: "Chasers are off.",
      sent: false,
      waiting: false,
    };
  }
  if (input.commitment.repliedAt) {
    return {
      blocked: false,
      message: "The contact already replied.",
      sent: false,
      waiting: false,
    };
  }
  const since =
    input.commitment.lastChasedAt ?? input.commitment.createdAt ?? input.now;
  if (
    await contactHasRepliedSince({
      contactId: input.commitment.contactId,
      since,
      userId: input.userId,
    })
  ) {
    await recordContactReply({
      contactId: input.commitment.contactId,
      summary: "A mailbox or autopilot reply arrived before the next chase.",
      userId: input.userId,
    });
    return {
      blocked: false,
      message: "Stopped: the contact replied.",
      sent: false,
      waiting: false,
    };
  }
  if (input.commitment.chaseCount >= MAX_OUTSIDE_CHASES) {
    const who =
      input.commitment.assignee?.trim() ||
      (input.commitment.contactId
        ? (
            await db
              .select({ name: contact.name })
              .from(contact)
              .where(eq(contact.id, input.commitment.contactId))
              .limit(1)
          )[0]?.name
        : null) ||
      "The contact";
    const created = await createTask({
      description: input.commitment.description,
      idempotencyKey: `${input.commitment.key}:escalate`,
      title: escalationTaskTitle(who, input.commitment.description),
      userId: input.userId,
    });
    await db
      .update(interactionCommitment)
      .set({
        chaseStage: "escalate",
        escalatedAt: input.now,
        escalationTaskId: created.task.id,
        status: "escalated",
        updatedAt: input.now,
      })
      .where(eq(interactionCommitment.id, input.commitment.id));
    await refreshFollowupLoop(input.userId, input.commitment.followupKey);
    return {
      blocked: false,
      message: "Escalated to an owner task.",
      sent: false,
      waiting: false,
    };
  }

  const contacts = await listInteractionContacts(
    input.userId,
    input.commitment.followupKey
  );
  const person =
    contacts.find((item) => item.id === input.commitment.contactId) ??
    matchExternalContact({
      assignee: input.commitment.assignee,
      assigneeType: input.commitment.assigneeType,
      contacts,
    });
  const email = person?.emails[0];
  const toolkit = await connectedMailToolkit(input.userId);
  const draft = chaserDraft({
    contactName: person?.name ?? input.commitment.assignee,
    description: input.commitment.description,
    dueAt: input.commitment.dueAt,
  });
  if (person?.doNotContact) {
    return blockChase({
      commitment: input.commitment,
      now: input.now,
      reason: "The contact asked not to be contacted.",
      taskId: null,
      userId: input.userId,
    });
  }
  if (!(email && toolkit && person?.verified)) {
    const created = await createTask({
      description: draft.body,
      idempotencyKey: `${input.commitment.key}:chase-task:${input.commitment.chaseCount + 1}`,
      title:
        `Chase ${person?.name ?? "the contact"}: ${input.commitment.description}`.slice(
          0,
          200
        ),
      userId: input.userId,
    });
    return blockChase({
      commitment: input.commitment,
      now: input.now,
      reason: "No verified email, so an owner task was created.",
      taskId: created.task.id,
      userId: input.userId,
    });
  }
  const payload: FollowupSendPayload = {
    body: draft.body,
    channel: "email",
    commitmentKey: input.commitment.key,
    mailbox: toolkit,
    recipients: [{ address: email, name: person.name }],
    sourceKey: input.commitment.followupKey,
    subject: draft.subject,
  };
  const call = mailSendCall(toolkit, payload);
  const account = await resolveMailSendAccount(input.userId, toolkit);
  const fullPayload = {
    ...payload,
    accountId: account.ok ? account.accountId : null,
    accountLabel: account.ok ? account.accountLabel : null,
    input: call.input,
    mailbox: toolkit,
    toolName: call.toolName,
  };
  const decision = await decideFollowupSend({
    payload: fullPayload,
    userId: input.userId,
  });
  if (decision.disposition === "owner_task") {
    const created = await createTask({
      description: `${decision.reason}\n\n${draft.body}`,
      idempotencyKey: `${input.commitment.key}:chase-limit:${input.commitment.chaseCount + 1}`,
      title: `Send this chase to ${email}`.slice(0, 200),
      userId: input.userId,
    });
    return blockChase({
      commitment: input.commitment,
      now: input.now,
      reason: decision.reason,
      taskId: created.task.id,
      userId: input.userId,
    });
  }

  if (input.commitment.approvalId) {
    const [existing] = await db
      .select()
      .from(missionApproval)
      .where(
        and(
          eq(missionApproval.id, input.commitment.approvalId),
          eq(missionApproval.userId, input.userId)
        )
      )
      .limit(1);
    const chaseApproval =
      existing?.payload &&
      typeof existing.payload === "object" &&
      existing.payload.commitmentKey === input.commitment.key;
    if (chaseApproval && existing?.status === "pending") {
      const expired =
        existing.expiresAt &&
        existing.expiresAt.getTime() <= input.now.getTime();
      if (!expired) {
        return {
          blocked: false,
          message: "Chase is waiting for approval.",
          sent: false,
          waiting: true,
        };
      }
      await expireApproval(existing.id);
      return stopExpiredChase({
        approvalId: existing.id,
        commitment: input.commitment,
        draftBody: draft.body,
        email,
        now: input.now,
        userId: input.userId,
      });
    }
    if (chaseApproval && existing?.status === "expired") {
      return stopExpiredChase({
        approvalId: existing.id,
        commitment: input.commitment,
        draftBody: draft.body,
        email,
        now: input.now,
        userId: input.userId,
      });
    }
    if (chaseApproval && existing?.status === "rejected") {
      return blockChase({
        commitment: input.commitment,
        now: input.now,
        reason: "The owner rejected the chase, so chasing stopped.",
        userId: input.userId,
      });
    }
    if (chaseApproval && existing?.status === "sent") {
      await markChaseSent({
        commitment: input.commitment,
        now: input.now,
        userId: input.userId,
      });
      return {
        blocked: false,
        message: "Chase sent.",
        sent: true,
        waiting: false,
      };
    }
  }

  const attemptKey = input.commitment.approvalId
    ? `${input.commitment.key}:chase:${input.commitment.chaseCount + 1}:${input.commitment.approvalId}`
    : `${input.commitment.key}:chase:${input.commitment.chaseCount + 1}`;
  const approval = await createApproval({
    action: "send_followup",
    idempotencyKey: attemptKey,
    missionId: null,
    payload: fullPayload,
    reason: decision.reason,
    summary: `Chase ${email}: ${draft.subject}\n${draft.body}`,
    userId: input.userId,
  });
  await db
    .update(interactionCommitment)
    .set({ approvalId: approval.id, updatedAt: input.now })
    .where(eq(interactionCommitment.id, input.commitment.id));
  if (decision.allow && approval.status === "pending") {
    await decideApproval(approval.id, {
      decision: "approved",
      note: `Auto-approved by Yed (${decision.approvalMode}): ${decision.reason}`,
    });
    await saveApprovalProvenance({
      approvalId: approval.id,
      approvedBy: "yed",
      mode: decision.approvalMode,
      reason: decision.reason,
    });
    const outcome = await sendApprovedFollowup({
      approvalId: approval.id,
      userId: input.userId,
    });
    if (outcome.status === "sent") {
      await markChaseSent({
        commitment: input.commitment,
        now: input.now,
        userId: input.userId,
      });
      return {
        blocked: false,
        message: "Chase sent.",
        sent: true,
        waiting: false,
      };
    }
    if (outcome.status === "sending") {
      return {
        blocked: false,
        message: "Chase send is still in progress.",
        sent: false,
        waiting: true,
      };
    }
    const created = await createTask({
      description: `${outcome.error ?? "The chase was not sent."}\n\n${draft.body}`,
      idempotencyKey: `${input.commitment.key}:chase-send:${input.commitment.chaseCount + 1}`,
      title: `Send this chase to ${email}`.slice(0, 200),
      userId: input.userId,
    });
    return blockChase({
      commitment: input.commitment,
      now: input.now,
      reason: outcome.error ?? "The chase was not sent.",
      taskId: created.task.id,
      userId: input.userId,
    });
  }
  await saveApprovalProvenance({
    approvalId: approval.id,
    approvedBy: "owner",
    mode: decision.approvalMode,
    reason: decision.reason,
  });
  return {
    blocked: false,
    message: "Chase is waiting for approval.",
    sent: false,
    waiting: true,
  };
}

async function scheduleNextChase(input: {
  cadence: ChaseCadence;
  commitment: typeof interactionCommitment.$inferSelect;
  now: Date;
  stage: ChaseStage;
  userId: string;
  zone: string;
}): Promise<void> {
  if (input.commitment.assigneeType !== "external") {
    return;
  }
  if (input.stage === "on_due" || input.stage === "pre_due") {
    const next = nextBusinessInstant(
      addBusinessDays(input.now, chaseDelayDays(input.cadence, 1), input.zone),
      input.zone
    );
    await scheduleChaseTimer({
      commitmentKey: input.commitment.key,
      followupKey: input.commitment.followupKey,
      now: input.now,
      stage: "chase_1",
      targetAt: next,
      userId: input.userId,
    });
    return;
  }
  if (input.stage === "chase_1") {
    const next = nextBusinessInstant(
      addBusinessDays(input.now, chaseDelayDays(input.cadence, 2), input.zone),
      input.zone
    );
    await scheduleChaseTimer({
      commitmentKey: input.commitment.key,
      followupKey: input.commitment.followupKey,
      now: input.now,
      stage: "chase_2",
      targetAt: next,
      userId: input.userId,
    });
    return;
  }
  if (input.stage === "chase_2") {
    const next = nextBusinessInstant(
      addBusinessDays(
        input.now,
        escalationDelayDays(input.cadence),
        input.zone
      ),
      input.zone
    );
    await scheduleChaseTimer({
      commitmentKey: input.commitment.key,
      followupKey: input.commitment.followupKey,
      now: input.now,
      stage: "escalate",
      targetAt: next,
      userId: input.userId,
    });
  }
}

async function schedulePendingRecheck(input: {
  commitment: typeof interactionCommitment.$inferSelect;
  now: Date;
  stage: ChaseStage;
  userId: string;
  zone: string;
}): Promise<void> {
  const next = nextBusinessInstant(
    addBusinessDays(input.now, 1, input.zone),
    input.zone
  );
  await scheduleChaseTimer({
    commitmentKey: input.commitment.key,
    followupKey: input.commitment.followupKey,
    now: input.now,
    stage: input.stage,
    targetAt: next,
    userId: input.userId,
  });
}

export async function runFollowupTimer(
  timer: AgentTimer,
  now = new Date()
): Promise<string> {
  const payload = parsePayload(timer.payload);
  if (!payload) {
    return "The follow-up check payload was not readable.";
  }
  const zone = ownerTimeZone(await getUserTimeZone(timer.userId));
  const target = new Date(payload.targetAt);
  if (target.getTime() - now.getTime() > 60_000) {
    await scheduleChaseTimer({
      commitmentKey: payload.commitmentKey,
      followupKey: payload.followupKey,
      hop: payload.hop + 1,
      now,
      stage: payload.stage,
      targetAt: target,
      userId: timer.userId,
    });
    return "Chained the remaining wait.";
  }
  const commitment = await loadCommitment(timer.userId, payload.commitmentKey);
  if (!commitment) {
    return "The commitment is gone.";
  }
  await refreshCommitmentFromLinkedWork(timer.userId, commitment.id, now);
  const latest = await loadCommitment(timer.userId, payload.commitmentKey);
  if (latest?.status !== "open" || latest.repliedAt) {
    await refreshFollowupLoop(timer.userId, payload.followupKey);
    return "The commitment is already closed or replied.";
  }

  const ownerCheck =
    latest.assigneeType !== "external" ||
    payload.stage === "pre_due" ||
    payload.stage === "undated_checkin";
  const openAt = ownerCheck
    ? nextOwnerDaytimeInstant(now, zone)
    : nextBusinessInstant(now, zone);
  if (openAt.getTime() - now.getTime() > 60_000) {
    await scheduleChaseTimer({
      commitmentKey: payload.commitmentKey,
      deferredAt: openAt,
      followupKey: payload.followupKey,
      hop: payload.hop,
      now,
      stage: payload.stage === "chain" ? "on_due" : payload.stage,
      targetAt: openAt,
      userId: timer.userId,
    });
    return ownerCheck
      ? "Moved the check into daytime hours."
      : "Moved the check into business hours.";
  }
  if (ownerCheck && latest.chaseCount >= MAX_OWNER_NUDGES) {
    return "Owner reminder limit reached.";
  }
  if (ownerCheck && ownerReminderSentRecently(latest.lastChasedAt, now)) {
    await scheduleChaseTimer({
      commitmentKey: payload.commitmentKey,
      followupKey: payload.followupKey,
      now,
      stage: payload.stage,
      targetAt: nextOwnerReminderAt(latest.lastChasedAt, now, zone),
      userId: timer.userId,
    });
    return "Owner reminder already sent for this window.";
  }

  const settings = await loadFollowupPhase3Settings(timer.userId);
  let result = "Checked.";
  if (
    latest.assigneeType === "external" &&
    payload.stage !== "pre_due" &&
    payload.stage !== "undated_checkin"
  ) {
    if (payload.stage === "escalate") {
      const attempt = await chaseOutsideParty({
        cadence: settings.followupChaseCadence,
        commitment: { ...latest, chaseCount: MAX_OUTSIDE_CHASES },
        now,
        userId: timer.userId,
        zone,
      });
      result = attempt.message;
    } else if (payload.stage === "chase_1" || payload.stage === "chase_2") {
      const attempt = await chaseOutsideParty({
        cadence: settings.followupChaseCadence,
        commitment: latest,
        now,
        userId: timer.userId,
        zone,
      });
      result = attempt.message;
      const refreshed = await loadCommitment(
        timer.userId,
        payload.commitmentKey
      );
      if (
        attempt.sent &&
        refreshed?.status === "open" &&
        !refreshed.repliedAt
      ) {
        await scheduleNextChase({
          cadence: settings.followupChaseCadence,
          commitment: refreshed,
          now,
          stage: payload.stage,
          userId: timer.userId,
          zone,
        });
      } else if (
        attempt.waiting &&
        refreshed?.status === "open" &&
        !refreshed.repliedAt
      ) {
        await schedulePendingRecheck({
          commitment: refreshed,
          now,
          stage: payload.stage,
          userId: timer.userId,
          zone,
        });
      }
    } else {
      result = await batchOwnerReminders(timer.userId, now);
      await scheduleNextChase({
        cadence: settings.followupChaseCadence,
        commitment: latest,
        now,
        stage: "on_due",
        userId: timer.userId,
        zone,
      });
    }
  } else {
    result = await batchOwnerReminders(timer.userId, now);
    const refreshed = await loadCommitment(timer.userId, payload.commitmentKey);
    if (
      refreshed?.status === "open" &&
      !refreshed.repliedAt &&
      refreshed.chaseCount < MAX_OWNER_NUDGES
    ) {
      await scheduleChaseTimer({
        commitmentKey: payload.commitmentKey,
        followupKey: payload.followupKey,
        now,
        stage: payload.stage,
        targetAt: nextOwnerReminderAt(refreshed.lastChasedAt, now, zone),
        userId: timer.userId,
      });
    }
  }
  await refreshFollowupLoop(timer.userId, payload.followupKey);
  return result;
}

const NO_VERIFIED_EMAIL_REASON =
  "No verified email, so an owner task was created.";

async function rewriteSpentChaseTimers(input: {
  commitmentKey: string;
  now: Date;
  userId: string;
}) {
  await db
    .update(agentTimer)
    .set({
      idempotencyKey: sql`${agentTimer.idempotencyKey} || ':spent:' || ${agentTimer.id}::text`,
      updatedAt: input.now,
    })
    .where(
      and(
        eq(agentTimer.userId, input.userId),
        eq(agentTimer.kind, "followup"),
        sql`${agentTimer.payload} LIKE ${`%${input.commitmentKey}%`}`,
        inArray(agentTimer.status, ["done", "failed", "cancelled"])
      )
    );
}

async function cancelChaseOwnerTask(input: {
  commitmentKey: string;
  chaseCount: number;
  userId: string;
}) {
  const [ownerTask] = await db
    .select({ id: task.id, status: task.status })
    .from(task)
    .where(
      and(
        eq(task.userId, input.userId),
        eq(
          task.idempotencyKey,
          `${input.commitmentKey}:chase-task:${input.chaseCount + 1}`
        )
      )
    )
    .limit(1);
  if (
    ownerTask &&
    ownerTask.status !== "done" &&
    ownerTask.status !== "cancelled"
  ) {
    await updateTask({
      patch: { status: "cancelled" },
      taskId: ownerTask.id,
      userId: input.userId,
    });
  }
}

// After a verified email is attached, link open commitments and resume any
// chase that stopped only because the contact had no email.
export async function resumeChaseAfterVerifiedContact(input: {
  followupKey: string;
  now?: Date;
  userId: string;
}): Promise<void> {
  const now = input.now ?? new Date();
  const contacts = await listInteractionContacts(
    input.userId,
    input.followupKey
  );
  const rows = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, input.userId),
        eq(interactionCommitment.followupKey, input.followupKey)
      )
    );
  for (const row of rows) {
    const matched = matchExternalContact({
      assignee: row.assignee,
      assigneeType: row.assigneeType,
      contacts,
    });
    if (matched && row.contactId !== matched.id) {
      // biome-ignore lint/performance/noAwaitInLoops: each commitment is linked in turn
      await db
        .update(interactionCommitment)
        .set({ contactId: matched.id, updatedAt: now })
        .where(eq(interactionCommitment.id, row.id));
    }
    if (
      row.status === "blocked" &&
      row.blockedReason === NO_VERIFIED_EMAIL_REASON
    ) {
      await db
        .update(interactionCommitment)
        .set({
          blockedReason: null,
          chaseStage: null,
          contactId: matched?.id ?? row.contactId,
          status: "open",
          taskId: null,
          updatedAt: now,
        })
        .where(eq(interactionCommitment.id, row.id));
      await rewriteSpentChaseTimers({
        commitmentKey: row.key,
        now,
        userId: input.userId,
      });
      await cancelChaseOwnerTask({
        chaseCount: row.chaseCount,
        commitmentKey: row.key,
        userId: input.userId,
      });
    }
  }
  await scheduleCommitmentChecks({
    followupKey: input.followupKey,
    now,
    userId: input.userId,
  });
  await refreshFollowupLoop(input.userId, input.followupKey);
}
