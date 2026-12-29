import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { createTask, getUserTimeZone } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import {
  type AgentTimer,
  contact,
  interactionCommitment,
  interactionFollowup,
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
  chaseTimerKey,
  delaySecondsUntil,
  escalationTaskTitle,
  MAX_OUTSIDE_CHASES,
  nextBusinessInstant,
  ownerReminderText,
  ownerTimeZone,
  PRE_DUE_LEAD_MS,
  UNDATED_CHECKIN_BUSINESS_DAYS,
} from "@/lib/followups/chase-rules";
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
import { createApproval, decideApproval } from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";
import { MAX_DELAY_SECONDS, scheduleTimer } from "@/lib/timers/service";

type ChasePayload = {
  commitmentKey: string;
  followupKey: string;
  stage: ChaseStage;
  targetAt: string;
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
      return value;
    }
    return null;
  } catch {
    return null;
  }
}

async function scheduleChaseTimer(input: {
  commitmentKey: string;
  followupKey: string;
  stage: ChaseStage;
  targetAt: Date;
  userId: string;
}): Promise<void> {
  const delaySeconds = delaySecondsUntil(input.targetAt);
  const chain = chainDelaySeconds(delaySeconds);
  const stage = chain ? "chain" : input.stage;
  const key = chaseTimerKey(input.followupKey, input.commitmentKey, stage);
  const payload: ChasePayload = {
    commitmentKey: input.commitmentKey,
    followupKey: input.followupKey,
    stage: input.stage,
    targetAt: input.targetAt.toISOString(),
  };
  await scheduleTimer({
    delaySeconds: chain ?? Math.min(delaySeconds, MAX_DELAY_SECONDS),
    idempotencyKey: chain ? `${key}:${input.targetAt.toISOString()}` : key,
    kind: "followup",
    label: `Follow-up check: ${input.commitmentKey}`.slice(0, 200),
    payload: JSON.stringify(payload),
    userId: input.userId,
  });
}

export async function scheduleCommitmentChecks(input: {
  followupKey: string;
  userId: string;
}): Promise<number> {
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
    const matched =
      contacts.find(
        (person) =>
          person.name &&
          row.assignee &&
          person.name.trim().toLowerCase() === row.assignee.trim().toLowerCase()
      ) ?? (contacts.length === 1 ? contacts[0] : null);
    if (matched && !row.contactId) {
      // biome-ignore lint/performance/noAwaitInLoops: each commitment is linked then scheduled
      await db
        .update(interactionCommitment)
        .set({ contactId: matched.id, updatedAt: new Date() })
        .where(eq(interactionCommitment.id, row.id));
    }
    if (row.dueAt) {
      const preDue = nextBusinessInstant(
        new Date(row.dueAt.getTime() - PRE_DUE_LEAD_MS),
        zone
      );
      const onDue = nextBusinessInstant(row.dueAt, zone);
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
        stage: "pre_due",
        targetAt: preDue,
        userId: input.userId,
      });
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
        stage: "on_due",
        targetAt: onDue,
        userId: input.userId,
      });
    } else {
      const checkin = addBusinessDays(
        new Date(),
        UNDATED_CHECKIN_BUSINESS_DAYS,
        zone
      );
      await scheduleChaseTimer({
        commitmentKey: row.key,
        followupKey: input.followupKey,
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
    due.push(row);
  }
  if (due.length === 0) {
    return "Nothing open for the owner.";
  }
  const already = due.every(
    (row) =>
      row.lastChasedAt &&
      row.lastChasedAt.toISOString().slice(0, 13) ===
        now.toISOString().slice(0, 13)
  );
  if (already) {
    return "Owner reminder already sent for this window.";
  }
  const delivery = await notifyOwnerNow({
    text: ownerReminderText(
      due.map((row) => ({ description: row.description, dueAt: row.dueAt }))
    ),
    userId,
  });
  if (delivery.limited || delivery.delivered === "none") {
    throw new Error("Owner reminder was deferred by the notice limit.");
  }
  for (const row of due) {
    // biome-ignore lint/performance/noAwaitInLoops: each reminded commitment records the window
    await db
      .update(interactionCommitment)
      .set({ lastChasedAt: now, updatedAt: now })
      .where(eq(interactionCommitment.id, row.id));
  }
  return `Reminded the owner about ${due.length} open commitment(s).`;
}

async function chaseOutsideParty(input: {
  cadence: ChaseCadence;
  commitment: typeof interactionCommitment.$inferSelect;
  now: Date;
  userId: string;
}): Promise<string> {
  const settings = await loadFollowupPhase3Settings(input.userId);
  if (!settings.followupChasersEnabled) {
    return "Chasers are off.";
  }
  if (input.commitment.repliedAt) {
    return "The contact already replied.";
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
    return "Stopped: the contact replied.";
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
    await createTask({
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
        status: "escalated",
        updatedAt: input.now,
      })
      .where(eq(interactionCommitment.id, input.commitment.id));
    await refreshFollowupLoop(input.userId, input.commitment.followupKey);
    return "Escalated to an owner task.";
  }

  const contacts = await listInteractionContacts(
    input.userId,
    input.commitment.followupKey
  );
  const person =
    contacts.find((item) => item.id === input.commitment.contactId) ??
    (contacts.length === 1 ? contacts[0] : null);
  const email = person?.emails[0];
  const toolkit = await connectedMailToolkit(input.userId);
  const draft = chaserDraft({
    contactName: person?.name ?? input.commitment.assignee,
    description: input.commitment.description,
    dueAt: input.commitment.dueAt,
  });
  if (!(email && toolkit && person?.verified)) {
    await createTask({
      description: draft.body,
      idempotencyKey: `${input.commitment.key}:chase-task:${input.commitment.chaseCount + 1}`,
      title:
        `Chase ${person?.name ?? "the contact"}: ${input.commitment.description}`.slice(
          0,
          200
        ),
      userId: input.userId,
    });
    return "No verified email, so an owner task was created.";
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
    await createTask({
      description: `${decision.reason}\n\n${draft.body}`,
      idempotencyKey: `${input.commitment.key}:chase-limit:${input.commitment.chaseCount + 1}`,
      title: `Send this chase to ${email}`.slice(0, 200),
      userId: input.userId,
    });
    return decision.reason;
  }
  const approval = await createApproval({
    action: "send_followup",
    idempotencyKey: `${input.commitment.key}:chase:${input.commitment.chaseCount + 1}`,
    missionId: null,
    payload: fullPayload,
    reason: decision.reason,
    summary: `Chase ${email}: ${draft.subject}\n${draft.body}`,
    userId: input.userId,
  });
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
    await sendApprovedFollowup({
      approvalId: approval.id,
      userId: input.userId,
    });
  } else {
    await saveApprovalProvenance({
      approvalId: approval.id,
      approvedBy: "owner",
      mode: decision.approvalMode,
      reason: decision.reason,
    });
  }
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
  return decision.allow ? "Chase sent." : "Chase is waiting for approval.";
}

async function scheduleNextChase(input: {
  cadence: ChaseCadence;
  commitment: typeof interactionCommitment.$inferSelect;
  stage: ChaseStage;
  userId: string;
  zone: string;
}): Promise<void> {
  if (input.commitment.assigneeType !== "external") {
    return;
  }
  if (input.stage === "on_due" || input.stage === "pre_due") {
    const next = nextBusinessInstant(
      addBusinessDays(new Date(), chaseDelayDays(input.cadence, 1), input.zone),
      input.zone
    );
    await scheduleChaseTimer({
      commitmentKey: input.commitment.key,
      followupKey: input.commitment.followupKey,
      stage: "chase_1",
      targetAt: next,
      userId: input.userId,
    });
    return;
  }
  if (input.stage === "chase_1") {
    const next = nextBusinessInstant(
      addBusinessDays(new Date(), chaseDelayDays(input.cadence, 2), input.zone),
      input.zone
    );
    await scheduleChaseTimer({
      commitmentKey: input.commitment.key,
      followupKey: input.commitment.followupKey,
      stage: "chase_2",
      targetAt: next,
      userId: input.userId,
    });
    return;
  }
  if (input.stage === "chase_2") {
    await scheduleChaseTimer({
      commitmentKey: input.commitment.key,
      followupKey: input.commitment.followupKey,
      stage: "escalate",
      targetAt: nextBusinessInstant(new Date(), input.zone),
      userId: input.userId,
    });
  }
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

  const businessNow = nextBusinessInstant(now, zone);
  if (businessNow.getTime() - now.getTime() > 60_000) {
    await scheduleChaseTimer({
      commitmentKey: payload.commitmentKey,
      followupKey: payload.followupKey,
      stage: payload.stage === "chain" ? "on_due" : payload.stage,
      targetAt: businessNow,
      userId: timer.userId,
    });
    return "Moved the check into business hours.";
  }

  const settings = await loadFollowupPhase3Settings(timer.userId);
  let result = "Checked.";
  if (
    latest.assigneeType === "external" &&
    payload.stage !== "pre_due" &&
    payload.stage !== "undated_checkin"
  ) {
    if (payload.stage === "escalate") {
      result = await chaseOutsideParty({
        cadence: settings.followupChaseCadence,
        commitment: { ...latest, chaseCount: MAX_OUTSIDE_CHASES },
        now,
        userId: timer.userId,
      });
    } else if (payload.stage === "chase_1" || payload.stage === "chase_2") {
      result = await chaseOutsideParty({
        cadence: settings.followupChaseCadence,
        commitment: latest,
        now,
        userId: timer.userId,
      });
      const refreshed = await loadCommitment(
        timer.userId,
        payload.commitmentKey
      );
      if (refreshed?.status === "open" && !refreshed.repliedAt) {
        await scheduleNextChase({
          cadence: settings.followupChaseCadence,
          commitment: refreshed,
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
        stage: "on_due",
        userId: timer.userId,
        zone,
      });
    }
  } else {
    result = await batchOwnerReminders(timer.userId, now);
  }
  await refreshFollowupLoop(timer.userId, payload.followupKey);
  return result;
}
