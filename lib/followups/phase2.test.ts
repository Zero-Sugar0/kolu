import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  chat,
  contact,
  contactIdentifier,
  contactInteraction,
  interactionFollowup,
  meeting,
  missionApproval,
  ownerNotice,
  task,
  user,
  voiceCall,
} from "@/lib/db/schema";
import { setCalendarAttendeesForTests } from "@/lib/followups/calendar-attendees";
import { resolveInteractionContacts } from "@/lib/followups/contacts";
import { sweepFollowupApprovals } from "@/lib/followups/expiry";
import { setFollowupPlannerForTests } from "@/lib/followups/extract";
import { followupPlanSchema } from "@/lib/followups/plan";
import { followupKey } from "@/lib/followups/rules";
import {
  setFollowupSendForTests,
  setMailToolkitForTests,
} from "@/lib/followups/send";
import { runInteractionFollowup } from "@/lib/followups/service";
import { saveAutoSendRecap } from "@/lib/followups/settings";
import { decideMissionApproval } from "@/lib/missions/service";
import { createApproval } from "@/lib/missions/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("follow-through phase 2", { skip: !hasDatabase }, () => {
  let userId = "";

  before(async () => {
    const [created] = await db
      .insert(user)
      .values({
        email: `phase2-${Date.now()}@example.test`,
        name: "Phase Two",
        subscriptionPlan: "starter",
        subscriptionStatus: "active",
      })
      .returning({ id: user.id });
    userId = created.id;
    await db.insert(chat).values({
      createdAt: new Date(),
      title: "Follow-up digest",
      userId,
    });
  });

  after(async () => {
    setFollowupPlannerForTests(null);
    setFollowupSendForTests(null);
    setMailToolkitForTests(undefined);
    setCalendarAttendeesForTests(null);
    if (!userId) {
      return;
    }
    await db
      .delete(contactInteraction)
      .where(eq(contactInteraction.userId, userId));
    await db
      .delete(contactIdentifier)
      .where(eq(contactIdentifier.userId, userId));
    await db.delete(contact).where(eq(contact.userId, userId));
    const { autopilot, autopilotLead } = await import("@/lib/db/schema");
    await db.delete(autopilotLead).where(eq(autopilotLead.userId, userId));
    await db.delete(autopilot).where(eq(autopilot.userId, userId));
    await db
      .delete(interactionFollowup)
      .where(eq(interactionFollowup.userId, userId));
    await db.delete(missionApproval).where(eq(missionApproval.userId, userId));
    await db.delete(voiceCall).where(eq(voiceCall.userId, userId));
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(task).where(eq(task.userId, userId));
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    await db.delete(chat).where(eq(chat.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("extracts a plan from a messages-only call", async () => {
    setFollowupPlannerForTests((interaction) => {
      assert.equal(interaction.messages.length > 0, true);
      return followupPlanSchema.parse({
        items: [
          {
            channel: null,
            contact: null,
            details: "Call Pat back.",
            draft: null,
            dueAt: null,
            kind: "task",
            owner: null,
            title: "Call Pat back",
          },
        ],
        recap: {
          body: "Pat asked for a callback.",
          subject: "Callback",
        },
        summary: "Pat asked for a callback.",
      });
    });
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "inbound",
        durationSeconds: 40,
        fromNumber: "+15550001111",
        messages: [
          {
            at: new Date().toISOString(),
            callbackNumber: "+15550001111",
            callerName: "Pat",
            reason: "Asked for a callback",
          },
        ],
        status: "completed",
        toNumber: "+15550002222",
        transcript: [],
        userId,
      })
      .returning({ id: voiceCall.id });
    const key = followupKey({ id: call.id, kind: "call" });
    await db.insert(interactionFollowup).values({
      key,
      status: "queued",
      userId,
    });
    await runInteractionFollowup(key);
    const [row] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(row?.status, "done");
    assert.notEqual(
      row?.error,
      "The transcript was empty, so there was nothing to follow up on."
    );
    assert.equal(Boolean(row?.plan), true);
    const [created] = await db
      .select()
      .from(task)
      .where(and(eq(task.userId, userId), eq(task.title, "Call Pat back")));
    assert.equal(created?.title, "Call Pat back");
  });

  it("reuses one contact for the same email and links an existing lead", async () => {
    const { autopilot, autopilotLead } = await import("@/lib/db/schema");
    const [pilot] = await db
      .insert(autopilot)
      .values({
        goal: "Find buyers",
        kind: "leads",
        name: "Lead finder",
        userId,
      })
      .returning({ id: autopilot.id });
    const [lead] = await db
      .insert(autopilotLead)
      .values({
        autopilotId: pilot.id,
        email: "ama@selithub.test",
        leadKey: "email:ama@selithub.test",
        name: "Ama Mensah",
        source: "test",
        userId,
      })
      .returning({ id: autopilotLead.id });
    setCalendarAttendeesForTests(async () => [
      { email: "ama@selithub.test", name: "Ama Mensah" },
    ]);
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-lead-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/lead",
        participants: [{ id: 1, name: "Ama Mensah", present: true }],
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-lead",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Ama Mensah",
            startSeconds: 0,
            text: "Thanks.",
          },
        ],
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "done",
      userId,
    });
    const first = await resolveInteractionContacts(userId, {
      id: row.id,
      kind: "meeting",
    });
    const second = await resolveInteractionContacts(userId, {
      id: row.id,
      kind: "meeting",
    });
    assert.equal(first.contacts.length, 1);
    assert.equal(second.contacts.length, 1);
    assert.equal(first.contacts[0]?.id, second.contacts[0]?.id);
    assert.equal(first.contacts[0]?.leadId, lead.id);
    assert.deepEqual(first.contacts[0]?.emails, ["ama@selithub.test"]);
    await db.delete(autopilotLead).where(eq(autopilotLead.userId, userId));
    await db.delete(autopilot).where(eq(autopilot.userId, userId));
  });

  it("does not message a name-only participant", async () => {
    setCalendarAttendeesForTests(async () => []);
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-name-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/name",
        participants: [{ id: 1, name: "Ama Mensah", present: true }],
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u1",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Ama Mensah",
            startSeconds: 0,
            text: "Thanks.",
          },
        ],
        userId,
      })
      .returning({ id: meeting.id });
    await db.insert(interactionFollowup).values({
      key: followupKey({ id: row.id, kind: "meeting" }),
      status: "done",
      userId,
    });
    const resolved = await resolveInteractionContacts(userId, {
      id: row.id,
      kind: "meeting",
    });
    assert.equal(resolved.contacts.length, 0);
    assert.deepEqual(resolved.unresolved, ["Ama Mensah"]);
  });

  it("sends an approved recap once through mocked Gmail", async () => {
    let sends = 0;
    setMailToolkitForTests("gmail");
    setFollowupSendForTests(() => {
      sends += 1;
      return { error: null, providerMessageId: "msg-1", status: "sent" };
    });
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        body: "Thanks for the meeting.",
        channel: "email",
        followupRecap: true,
        input: {
          body: "Thanks for the meeting.",
          recipient_email: "ama@selithub.test",
          subject: "Recap",
        },
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:send-once",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap for ama@selithub.test.",
      summary: "Send recap",
      userId,
    });
    const first = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    const second = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.equal(
      first && "carriedOut" in first ? first.carriedOut : false,
      true
    );
    assert.equal(second, null);
    assert.equal(sends, 1);
    const [stored] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(stored?.status, "sent");
  });

  it("does not resend when the send result is unknown", async () => {
    let sends = 0;
    setFollowupSendForTests(() => {
      sends += 1;
      return {
        error: "timeout",
        providerMessageId: null,
        status: "unknown",
      };
    });
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        body: "Thanks.",
        channel: "email",
        input: { recipient_email: "ama@selithub.test" },
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:unknown",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    const { sendApprovedFollowup } = await import("@/lib/followups/send");
    await sendApprovedFollowup({ approvalId: approval.id, userId });
    assert.equal(sends, 1);
    const [stored] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(stored?.status, "unknown");
  });

  it("falls back to an owner task when no mail app is connected", async () => {
    setMailToolkitForTests(null);
    setFollowupPlannerForTests(() =>
      followupPlanSchema.parse({
        items: [],
        recap: { body: "Thanks for the call.", subject: "Recap" },
        summary: "Thanks for the call.",
      })
    );
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "outbound",
        durationSeconds: 20,
        fromNumber: "+15550003333",
        status: "completed",
        toNumber: "+15550004444",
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
    await runInteractionFollowup(key);
    const [row] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(row?.recapStatus, "owner_task");
  });

  it("keeps recap auto-send off by default", async () => {
    const [row] = await db
      .select({ autoSendRecap: user.autoSendRecap })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(row?.autoSendRecap, false);
    await saveAutoSendRecap(userId, true);
    const [updated] = await db
      .select({ autoSendRecap: user.autoSendRecap })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(updated?.autoSendRecap, true);
    await saveAutoSendRecap(userId, false);
  });

  it("reminds once before expiry and creates an owner task when it expires", async () => {
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        followupRecap: true,
        sourceKey: "meeting:expire",
      },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await db
      .update(missionApproval)
      .set({
        createdAt: new Date(Date.now() - 23 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      })
      .where(eq(missionApproval.id, approval.id));
    const first = await sweepFollowupApprovals(new Date());
    const second = await sweepFollowupApprovals(new Date());
    assert.equal(first.reminded, 1);
    assert.equal(second.reminded, 0);
    await db
      .update(missionApproval)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(missionApproval.id, approval.id));
    const expired = await sweepFollowupApprovals(new Date());
    assert.equal(expired.expired, 1);
    const [ownerTask] = await db
      .select()
      .from(task)
      .where(
        and(
          eq(task.userId, userId),
          eq(task.idempotencyKey, `approval:${approval.id}:expired`)
        )
      );
    assert.equal(ownerTask?.title, "A follow-up approval expired");
  });
});
