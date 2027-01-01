import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  agentTimer,
  autopilot,
  autopilotLead,
  businessMemory,
  chat,
  contact,
  contactIdentifier,
  contactInteraction,
  interactionCommitment,
  interactionFollowup,
  meeting,
  message,
  missionApproval,
  ownerNotice,
  participantNameMap,
  task,
  user,
  voiceCall,
} from "@/lib/db/schema";
import { setApprovalModeForTests } from "@/lib/decisions/approval-mode";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { setCalendarAttendeesForTests } from "@/lib/followups/calendar-attendees";
import { runFollowupTimer } from "@/lib/followups/chase";
import { confirmOwnerContact } from "@/lib/followups/contacts";
import { setFollowupPlannerForTests } from "@/lib/followups/extract";
import { followupPlanSchema } from "@/lib/followups/plan";
import { followupKey } from "@/lib/followups/rules";
import {
  sendApprovedFollowup,
  setFollowupSendForTests,
  setMailToolkitForTests,
} from "@/lib/followups/send";
import { runInteractionFollowup } from "@/lib/followups/service";
import { decideMissionApproval } from "@/lib/missions/service";
import { setTimerPublishForTests } from "@/lib/timers/service";

const hasDatabase = Boolean(process.env.POSTGRES_URL);
const savedEnv = snapshotEnv();

function recapPlan(input?: { assignee?: string; dueAt?: string | null }) {
  return followupPlanSchema.parse({
    commitments: [
      {
        assignee: input?.assignee ?? "the contact",
        assigneeType: "external",
        description: "Send the signed form",
        dueAt:
          input?.dueAt ?? new Date(Date.now() + 3 * 86_400_000).toISOString(),
        evidenceQuote: "I will send the signed form.",
        priority: "medium",
      },
    ],
    items: [],
    recap: {
      body: "Thanks for the conversation. Please send the signed form.",
      subject: "Recap",
    },
    summary: "They will send the signed form.",
  });
}

describe("follow-through contact email resume", { skip: !hasDatabase }, () => {
  let userId = "";

  before(async () => {
    setTimerPublishForTests((input) =>
      Promise.resolve({ messageId: `msg_${input.timerId}` })
    );
    const [created] = await db
      .insert(user)
      .values({
        email: `contact-resume-${Date.now()}@example.test`,
        name: "Contact Resume",
        subscriptionPlan: "starter",
        subscriptionStatus: "active",
        timeZone: "Africa/Accra",
      })
      .returning({ id: user.id });
    userId = created.id;
    const [createdChat] = await db
      .insert(chat)
      .values({
        createdAt: new Date(),
        title: "Follow-up digest",
        userId,
      })
      .returning({ id: chat.id });
    await db.insert(message).values({
      attachments: [],
      chatId: createdChat.id,
      createdAt: new Date(),
      parts: [],
      role: "user",
    });
  });

  after(async () => {
    setFollowupPlannerForTests(null);
    setFollowupSendForTests(null);
    setMailToolkitForTests(undefined);
    setCalendarAttendeesForTests(null);
    setTimerPublishForTests(null);
    setApprovalModeForTests(null);
    resetDecisionTransport();
    restoreEnv(savedEnv);
    if (!userId) {
      return;
    }
    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
    await db
      .delete(contactInteraction)
      .where(eq(contactInteraction.userId, userId));
    await db
      .delete(contactIdentifier)
      .where(eq(contactIdentifier.userId, userId));
    await db.delete(contact).where(eq(contact.userId, userId));
    await db.delete(autopilotLead).where(eq(autopilotLead.userId, userId));
    await db.delete(autopilot).where(eq(autopilot.userId, userId));
    await db
      .delete(interactionCommitment)
      .where(eq(interactionCommitment.userId, userId));
    await db
      .delete(interactionFollowup)
      .where(eq(interactionFollowup.userId, userId));
    await db.delete(missionApproval).where(eq(missionApproval.userId, userId));
    await db.delete(voiceCall).where(eq(voiceCall.userId, userId));
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(task).where(eq(task.userId, userId));
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    await db.delete(businessMemory).where(eq(businessMemory.userId, userId));
    await db.delete(agentMemoryFile).where(eq(agentMemoryFile.userId, userId));
    const chats = await db
      .select({ id: chat.id })
      .from(chat)
      .where(eq(chat.userId, userId));
    for (const row of chats) {
      // biome-ignore lint/performance/noAwaitInLoops: each chat's messages are removed first
      await db.delete(message).where(eq(message.chatId, row.id));
    }
    await db.delete(chat).where(eq(chat.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  async function insertCall(phone: string) {
    await clearNotices();
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "outbound",
        durationSeconds: 30,
        fromNumber: "+15550001000",
        status: "completed",
        toNumber: phone,
        transcript: [
          { at: new Date().toISOString(), role: "user", text: "Thanks." },
        ],
        userId,
      })
      .returning({ id: voiceCall.id });
    const key = followupKey({ id: call.id, kind: "call" });
    await db.insert(interactionFollowup).values({
      key,
      status: "queued",
      userId,
    });
    return { callId: call.id, key };
  }

  async function insertPastedMeeting(name: string) {
    await clearNotices();
    await db
      .delete(participantNameMap)
      .where(eq(participantNameMap.userId, userId));
    setCalendarAttendeesForTests(async () => []);
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-paste-${Date.now()}-${name}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/paste",
        participants: [{ id: 1, name, present: true }],
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: `u-${name}`,
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: name,
            startSeconds: 0,
            text: "Thanks.",
          },
        ],
        updatedAt: new Date(Date.now() - 120_000),
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "queued",
      userId,
    });
    return { key, meetingId: row.id };
  }

  async function clearNotices() {
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
  }

  function recapApprovals(key: string) {
    return db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.userId, userId))
      .then((rows) =>
        rows.filter((item) => {
          const payload = item.payload as { sourceKey?: string } | null;
          return payload?.sourceKey === key;
        })
      );
  }

  it("keeps a phone-only call recap as an owner task", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan());
    const { key } = await insertCall("+15550002001");
    await runInteractionFollowup(key);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "owner_task");
    assert.equal((await recapApprovals(key)).length, 0);
  });

  it("emails a call recap when the contact already has that phone and a verified email", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan());
    const [person] = await db
      .insert(contact)
      .values({
        name: "Known Caller",
        source: "owner_confirmed",
        userId,
        verified: true,
        verifiedAt: new Date(),
      })
      .returning();
    await db.insert(contactIdentifier).values([
      {
        contactId: person.id,
        kind: "phone",
        userId,
        value: "+15550002002",
      },
      {
        contactId: person.id,
        kind: "email",
        userId,
        value: "known.caller@example.test",
      },
    ]);
    const { key } = await insertCall("+15550002002");
    await runInteractionFollowup(key);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "awaiting_approval");
    const approvals = await recapApprovals(key);
    assert.equal(approvals.length, 1);
    const payload = approvals[0]?.payload as {
      recipients?: { address: string }[];
    } | null;
    assert.equal(
      payload?.recipients?.[0]?.address,
      "known.caller@example.test"
    );
  });

  it("reuses a lead email when exactly one lead stores the call phone", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan());
    const [pilot] = await db
      .insert(autopilot)
      .values({
        goal: "Find buyers",
        kind: "leads",
        name: "Lead finder",
        userId,
      })
      .returning({ id: autopilot.id });
    await db.insert(autopilotLead).values({
      autopilotId: pilot.id,
      email: "lead.caller@example.test",
      leadKey: "email:lead.caller@example.test",
      name: "Lead Caller",
      profile: { phone: "+15550002003" },
      source: "test",
      userId,
    });
    const { key } = await insertCall("+15550002003");
    await runInteractionFollowup(key);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "awaiting_approval");
    const approvals = await recapApprovals(key);
    assert.equal(
      (approvals[0]?.payload as { recipients?: { address: string }[] } | null)
        ?.recipients?.[0]?.address,
      "lead.caller@example.test"
    );
  });

  it("creates the missing call recap approval after the owner confirms an email", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan());
    const { key } = await insertCall("+15550002004");
    await runInteractionFollowup(key);
    const saved = await confirmOwnerContact({
      address: "call.owner@example.test",
      followupKey: key,
      userId,
    });
    assert.equal(saved?.emails[0], "call.owner@example.test");
    assert.equal(saved?.phones[0], "+15550002004");
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "awaiting_approval");
    assert.equal((await recapApprovals(key)).length, 1);
    const [commitment] = await db
      .select()
      .from(interactionCommitment)
      .where(eq(interactionCommitment.followupKey, key));
    assert.equal(commitment?.contactId, saved?.id);
    const timers = await db
      .select()
      .from(agentTimer)
      .where(eq(agentTimer.userId, userId));
    assert.equal(
      timers.some((row) => row.payload.includes(commitment?.key ?? "missing")),
      true
    );
  });

  it("recreates a pasted-meeting recap approval after Confirm contact", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan({ assignee: "Ama Mensah" }));
    const { key } = await insertPastedMeeting("Ama Mensah");
    await runInteractionFollowup(key);
    const [beforeConfirm] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(beforeConfirm?.recapStatus, "owner_task");
    assert.deepEqual(beforeConfirm?.unresolvedParticipants, ["Ama Mensah"]);
    const saved = await confirmOwnerContact({
      address: "ama.paste@example.test",
      followupKey: key,
      name: "Ama Mensah",
      userId,
    });
    const [afterConfirm] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(afterConfirm?.recapStatus, "awaiting_approval");
    assert.deepEqual(afterConfirm?.unresolvedParticipants, []);
    assert.equal((await recapApprovals(key)).length, 1);
    const [commitment] = await db
      .select()
      .from(interactionCommitment)
      .where(eq(interactionCommitment.followupKey, key));
    assert.equal(commitment?.contactId, saved?.id);
  });

  it("does not duplicate a recap approval or send when contact confirm is repeated", async () => {
    setMailToolkitForTests("gmail");
    let sends = 0;
    setFollowupSendForTests(() => {
      sends += 1;
      return { error: null, providerMessageId: "once-1", status: "sent" };
    });
    setFollowupPlannerForTests(() => recapPlan({ assignee: "Ama Mensah" }));
    const { key } = await insertPastedMeeting("Ama Mensah");
    await runInteractionFollowup(key);
    await confirmOwnerContact({
      address: "ama.once@example.test",
      followupKey: key,
      name: "Ama Mensah",
      userId,
    });
    await confirmOwnerContact({
      address: "ama.once@example.test",
      followupKey: key,
      name: "Ama Mensah",
      userId,
    });
    const approvals = await recapApprovals(key);
    assert.equal(approvals.length, 1);
    assert.equal(sends, 0);
    await decideMissionApproval({
      approvalId: approvals[0]?.id ?? "",
      decision: "approved",
    });
    await sendApprovedFollowup({
      approvalId: approvals[0]?.id ?? "",
      userId,
    });
    await sendApprovedFollowup({
      approvalId: approvals[0]?.id ?? "",
      userId,
    });
    assert.equal(sends, 1);
  });

  it("keeps Phase 2 hard limits after a verified email is confirmed", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan({ assignee: "Ama Mensah" }));
    const [pilot] = await db
      .insert(autopilot)
      .values({
        goal: "Find buyers",
        kind: "leads",
        name: "Lead finder",
        userId,
      })
      .returning({ id: autopilot.id });
    await db.insert(autopilotLead).values({
      autopilotId: pilot.id,
      email: "blocked.paste@example.test",
      leadKey: "email:blocked.paste@example.test",
      name: "Ama Mensah",
      source: "test",
      status: "do_not_contact",
      userId,
    });
    const { key } = await insertPastedMeeting("Ama Mensah");
    await runInteractionFollowup(key);
    await confirmOwnerContact({
      address: "blocked.paste@example.test",
      followupKey: key,
      name: "Ama Mensah",
      userId,
    });
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "owner_task");
    assert.equal((await recapApprovals(key)).length, 0);

    enableDecisions();
    setApprovalModeForTests("always_ask");
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
    }));
    const asked = await insertPastedMeeting("Kojo Paste");
    await runInteractionFollowup(asked.key);
    await confirmOwnerContact({
      address: "kojo.paste@example.test",
      followupKey: asked.key,
      name: "Kojo Paste",
      userId,
    });
    const [askedFollowup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, asked.key));
    assert.equal(askedFollowup?.recapStatus, "awaiting_approval");
    const askedApprovals = await recapApprovals(asked.key);
    assert.equal(askedApprovals[0]?.status, "pending");
  });

  it("resumes a chase that stopped only because the contact had no email", async () => {
    setMailToolkitForTests("gmail");
    setFollowupPlannerForTests(() => recapPlan());
    const { key } = await insertCall("+15550002005");
    await runInteractionFollowup(key);
    const [commitment] = await db
      .select()
      .from(interactionCommitment)
      .where(eq(interactionCommitment.followupKey, key));
    assert.ok(commitment);
    const now = new Date("2026-12-29T10:00:00.000Z");
    const [timer] = await db
      .insert(agentTimer)
      .values({
        fireAt: now,
        idempotencyKey: `${commitment.key}:no-email-resume`,
        kind: "followup",
        label: "chase",
        payload: JSON.stringify({
          commitmentKey: commitment.key,
          followupKey: key,
          hop: 0,
          stage: "chase_1",
          targetAt: now.toISOString(),
        }),
        status: "scheduled",
        userId,
      })
      .returning();
    const blocked = await runFollowupTimer(timer, now);
    assert.match(blocked, /owner task|verified email/i);
    await confirmOwnerContact({
      address: "chase.resume@example.test",
      followupKey: key,
      userId,
    });
    const [reopened] = await db
      .select()
      .from(interactionCommitment)
      .where(eq(interactionCommitment.id, commitment.id));
    assert.equal(reopened?.status, "open");
    assert.equal(reopened?.blockedReason, null);
    const [chaseTimer] = await db
      .insert(agentTimer)
      .values({
        fireAt: now,
        idempotencyKey: `${commitment.key}:after-email`,
        kind: "followup",
        label: "chase",
        payload: JSON.stringify({
          commitmentKey: commitment.key,
          followupKey: key,
          hop: 0,
          stage: "chase_1",
          targetAt: now.toISOString(),
        }),
        status: "scheduled",
        userId,
      })
      .returning();
    const chased = await runFollowupTimer(chaseTimer, now);
    assert.match(chased, /approval|Ask|waiting/i);
    const [afterChase] = await db
      .select()
      .from(interactionCommitment)
      .where(eq(interactionCommitment.id, commitment.id));
    assert.equal(afterChase?.status, "open");
    assert.equal(afterChase?.chaseCount, 0);
  });
});
