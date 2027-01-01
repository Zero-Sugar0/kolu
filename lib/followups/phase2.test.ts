import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { setAppSessionExecuteForTests } from "@/lib/ai/tools/apps";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  agentTimer,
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
  task,
  user,
  voiceCall,
} from "@/lib/db/schema";
import { setCalendarAttendeesForTests } from "@/lib/followups/calendar-attendees";
import {
  confirmOwnerContact,
  resolveInteractionContacts,
  resolveVerifiedRecipient,
} from "@/lib/followups/contacts";
import { runFollowupStep } from "@/lib/followups/execute";
import { sweepFollowupApprovals } from "@/lib/followups/expiry";
import { setFollowupPlannerForTests } from "@/lib/followups/extract";
import { followupPlanSchema } from "@/lib/followups/plan";
import { recapHasNewOwnerCommitments } from "@/lib/followups/recap";
import { followupKey } from "@/lib/followups/rules";
import {
  recipientsFromMailPayload,
  sendApprovedFollowup,
  setConnectedMailAppsForTests,
  setFollowupSendForTests,
  setMailAccountsForTests,
  setMailToolkitForTests,
} from "@/lib/followups/send";
import { runInteractionFollowup } from "@/lib/followups/service";
import { savePreferredMailApp } from "@/lib/followups/settings";
import { decideMissionApproval } from "@/lib/missions/service";
import { createApproval, decideApproval } from "@/lib/missions/store";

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
    setConnectedMailAppsForTests(undefined);
    setMailAccountsForTests(undefined);
    setAppSessionExecuteForTests(null);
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
    const chats = await db
      .select({ id: chat.id })
      .from(chat)
      .where(eq(chat.userId, userId));
    for (const row of chats) {
      // biome-ignore lint/performance/noAwaitInLoops: each chat's messages are removed before the chat
      await db.delete(message).where(eq(message.chatId, row.id));
    }
    await db.delete(chat).where(eq(chat.userId, userId));
    await db.delete(businessMemory).where(eq(businessMemory.userId, userId));
    await db.delete(agentMemoryFile).where(eq(agentMemoryFile.userId, userId));
    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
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

  it("defaults follow-up mail to Gmail when both apps are connected", async () => {
    const [row] = await db
      .select({
        approvalMode: user.approvalMode,
        preferredMailApp: user.preferredMailApp,
      })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(row?.approvalMode, "always_ask");
    assert.equal(row?.preferredMailApp, "gmail");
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
    // Other follow-up files sweep every pending approval in parallel, so this
    // test checks this approval rather than the global reminded/expired counts.
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    await sweepFollowupApprovals(new Date());
    const [reminded] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.ok(reminded?.remindedAt);
    const { remindedAt } = reminded;
    await sweepFollowupApprovals(new Date());
    const [remindedAgain] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(remindedAgain?.remindedAt?.getTime(), remindedAt.getTime());
    await db
      .update(missionApproval)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(missionApproval.id, approval.id));
    await sweepFollowupApprovals(new Date());
    const [expired] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(expired?.status, "expired");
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

  it("sends through the mocked Composio session, not the apps tool map", async () => {
    const calls: { input: Record<string, unknown>; toolName: string }[] = [];
    setMailToolkitForTests("gmail");
    setFollowupSendForTests(null);
    setAppSessionExecuteForTests((toolName, input) => {
      calls.push({ input, toolName });
      return Promise.resolve({
        data: { id: "composio-msg-1" },
        resultType: "completed",
      });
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
        mailbox: "gmail",
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:session-send",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap for ama@selithub.test.",
      summary: "Send recap via Gmail",
      userId,
    });
    const decided = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.equal(
      decided && "carriedOut" in decided ? decided.carriedOut : false,
      true
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.toolName, "GMAIL_SEND_EMAIL");
    assert.equal(calls[0]?.input.recipient_email, "ama@selithub.test");
    const [stored] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(stored?.status, "sent");
    assert.match(stored?.decisionNote ?? "", /composio-msg-1/);
  });

  it("does not switch mailbox when the chosen app is disconnected", async () => {
    setConnectedMailAppsForTests(["outlook"]);
    setAppSessionExecuteForTests(() =>
      Promise.resolve({
        data: { id: "should-not-send" },
        resultType: "completed",
      })
    );
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        body: "Thanks.",
        channel: "email",
        input: { recipient_email: "ama@selithub.test" },
        mailbox: "gmail",
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:mailbox-gone",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap.",
      summary: "Send recap via Gmail",
      userId,
    });
    await decideApproval(approval.id, { decision: "approved" });
    const outcome = await sendApprovedFollowup({
      approvalId: approval.id,
      userId,
    });
    assert.equal(outcome.status, "failed");
    assert.match(outcome.error ?? "", /Gmail mailbox is no longer connected/);
  });

  it("uses the stored mailbox preference when both apps are connected", async () => {
    setConnectedMailAppsForTests(["gmail", "outlook"]);
    await savePreferredMailApp(userId, "outlook");
    const { connectedMailToolkit } = await import("@/lib/followups/send");
    assert.equal(await connectedMailToolkit(userId), "outlook");
    await savePreferredMailApp(userId, "gmail");
  });

  it("does not send a model-extracted unverified email", async () => {
    setCalendarAttendeesForTests(async () => [
      { email: "ama@selithub.test", name: "Ama Mensah" },
    ]);
    setMailToolkitForTests("gmail");
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-unverified-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/unverified",
        participants: [{ id: 1, name: "Ama Mensah", present: true }],
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "done",
      userId,
    });
    await resolveInteractionContacts(userId, { id: row.id, kind: "meeting" });
    const result = await runFollowupStep(userId, key, {
      action: "send_followup",
      commitmentKeys: [],
      index: 0,
      payload: {
        contact: "bob@evil.test",
        draft: "Hello Bob",
      },
      summary: "Follow up with Bob",
      type: "approval",
    });
    const [approval] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, result.approvalId ?? ""));
    const payload = approval?.payload as {
      channel?: string;
      toolName?: string;
    };
    assert.equal(payload?.channel, undefined);
    assert.equal(payload?.toolName, undefined);
    assert.match(approval?.reason ?? "", /No verified address/);
  });

  it("does not substitute another participant when the name is unresolved", async () => {
    setCalendarAttendeesForTests(async () => [
      { email: "ama@selithub.test", name: "Ama Mensah" },
    ]);
    setMailToolkitForTests("gmail");
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-bob-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/bob",
        participants: [
          { id: 1, name: "Ama Mensah", present: true },
          { id: 2, name: "Bob", present: true },
        ],
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "done",
      userId,
    });
    const resolved = await resolveInteractionContacts(userId, {
      id: row.id,
      kind: "meeting",
    });
    assert.equal(resolveVerifiedRecipient(resolved.contacts, "Bob"), null);
    const result = await runFollowupStep(userId, key, {
      action: "send_followup",
      commitmentKeys: [],
      index: 0,
      payload: { contact: "Bob", draft: "Hello Bob" },
      summary: "Follow up with Bob",
      type: "approval",
    });
    const [approval] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, result.approvalId ?? ""));
    const payload = approval?.payload as {
      recipients?: { address: string }[];
      toolName?: string;
    };
    assert.equal(payload?.toolName, undefined);
    assert.equal(
      payload?.recipients?.some(
        (item) => item.address === "ama@selithub.test"
      ) ?? false,
      false
    );
  });

  it("does not auto-send a recap to a brand-new attendee", async () => {
    setMailToolkitForTests("gmail");
    let sends = 0;
    setFollowupSendForTests(() => {
      sends += 1;
      return { error: null, providerMessageId: "auto-1", status: "sent" };
    });
    setCalendarAttendeesForTests(async () => [
      { email: "new.person@selithub.test", name: "New Person" },
    ]);
    setFollowupPlannerForTests(() =>
      followupPlanSchema.parse({
        items: [],
        recap: { body: "Thanks for the meeting.", subject: "Recap" },
        summary: "Thanks for the meeting.",
      })
    );
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-new-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/new",
        participants: [{ id: 1, name: "New Person", present: true }],
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-new",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "New Person",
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
    await runInteractionFollowup(key);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "awaiting_approval");
    assert.equal(sends, 0);
  });

  it("does not auto-send when the plan has a new owner commitment", async () => {
    assert.equal(
      recapHasNewOwnerCommitments(
        followupPlanSchema.parse({
          commitments: [
            {
              assignee: "Owner",
              assigneeType: "owner",
              description: "Send the proposal",
              dueAt: null,
              evidenceQuote: null,
              priority: "medium",
            },
          ],
          items: [],
          recap: { body: "Thanks.", subject: "Recap" },
          summary: "Thanks.",
        })
      ),
      true
    );
    setMailToolkitForTests("gmail");
    let sends = 0;
    setFollowupSendForTests(() => {
      sends += 1;
      return { error: null, providerMessageId: "auto-2", status: "sent" };
    });
    const [known] = await db
      .insert(contact)
      .values({
        name: "Known Person",
        source: "calendar_attendee",
        userId,
        verified: true,
        verifiedAt: new Date(),
      })
      .returning({ id: contact.id });
    await db.insert(contactIdentifier).values({
      contactId: known.id,
      kind: "email",
      userId,
      value: "known.person@selithub.test",
    });
    setCalendarAttendeesForTests(async () => [
      { email: "known.person@selithub.test", name: "Known Person" },
    ]);
    setFollowupPlannerForTests(() =>
      followupPlanSchema.parse({
        commitments: [
          {
            assignee: "Owner",
            assigneeType: "owner",
            description: "Send the proposal",
            dueAt: null,
            evidenceQuote: null,
            priority: "medium",
          },
        ],
        items: [
          {
            channel: "message",
            contact: "Known Person",
            details: "Send the proposal",
            draft: "Here is the proposal.",
            dueAt: null,
            kind: "outside_contact",
            owner: "Owner",
            title: "Send the proposal",
          },
        ],
        recap: { body: "Thanks for the meeting.", subject: "Recap" },
        summary: "The owner will send the proposal.",
      })
    );
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-commit-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/commit",
        participants: [{ id: 1, name: "Known Person", present: true }],
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-commit",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Known Person",
            startSeconds: 0,
            text: "Please send the proposal.",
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
    await runInteractionFollowup(key);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "awaiting_approval");
    assert.equal(sends, 0);
  });

  it("leaves an in-flight send alone when a second caller arrives", async () => {
    let release: (() => void) | undefined;
    const started = new Promise<void>((resolve) => {
      setFollowupSendForTests(
        () =>
          new Promise((finish) => {
            resolve();
            release = () =>
              finish({
                error: null,
                providerMessageId: "slow-1",
                status: "sent",
              });
          })
      );
    });
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        body: "Thanks.",
        channel: "email",
        input: { recipient_email: "ama@selithub.test" },
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:concurrent",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await decideApproval(approval.id, { decision: "approved" });
    const first = sendApprovedFollowup({ approvalId: approval.id, userId });
    await started;
    const second = await sendApprovedFollowup({
      approvalId: approval.id,
      userId,
    });
    assert.equal(second.status, "sending");
    const [inFlight] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(inFlight?.status, "sending");
    release?.();
    const finished = await first;
    assert.equal(finished.status, "sent");
    const [stored] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(stored?.status, "sent");
  });

  it("marks recap owner_task on expiry and skipped on reject", async () => {
    const expireKey = "meeting:expire-recap";
    await db.insert(interactionFollowup).values({
      key: expireKey,
      recapStatus: "awaiting_approval",
      status: "done",
      userId,
    });
    const expiring = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: { followupRecap: true, sourceKey: expireKey },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await db
      .update(missionApproval)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(missionApproval.id, expiring.id));
    await sweepFollowupApprovals(new Date());
    const [expiredFollowup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, expireKey));
    assert.equal(expiredFollowup?.recapStatus, "owner_task");

    const rejectKey = "meeting:reject-recap";
    await db.insert(interactionFollowup).values({
      key: rejectKey,
      recapStatus: "awaiting_approval",
      status: "done",
      userId,
    });
    const rejecting = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: { followupRecap: true, sourceKey: rejectKey },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await decideMissionApproval({
      approvalId: rejecting.id,
      decision: "rejected",
    });
    const [rejectedFollowup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, rejectKey));
    assert.equal(rejectedFollowup?.recapStatus, "skipped");
  });

  it("keeps a sent recap sent when the follow-up is retried", async () => {
    setMailToolkitForTests("gmail");
    setFollowupSendForTests(() => ({
      error: null,
      providerMessageId: "retry-1",
      status: "sent",
    }));
    setCalendarAttendeesForTests(async () => [
      { email: "retry.person@selithub.test", name: "Retry Person" },
    ]);
    setFollowupPlannerForTests(() =>
      followupPlanSchema.parse({
        items: [],
        recap: { body: "Thanks for the meeting.", subject: "Recap" },
        summary: "Thanks for the meeting.",
      })
    );
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-retry-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/retry",
        participants: [{ id: 1, name: "Retry Person", present: true }],
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-retry",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Retry Person",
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
    await runInteractionFollowup(key);
    const [approval] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.userId, userId));
    const recapApproval = (
      await db
        .select()
        .from(missionApproval)
        .where(eq(missionApproval.userId, userId))
    ).find((item) => {
      const payload = item.payload as { sourceKey?: string } | null;
      return payload?.sourceKey === key;
    });
    assert.equal(Boolean(recapApproval), true);
    await decideMissionApproval({
      approvalId: recapApproval?.id ?? approval.id,
      decision: "approved",
    });
    await db
      .update(interactionFollowup)
      .set({ status: "queued" })
      .where(eq(interactionFollowup.key, key));
    await runInteractionFollowup(key);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.recapStatus, "sent");
  });

  it("confirms a contact only for the owning follow-up and clears the unresolved name", async () => {
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-confirm-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/confirm",
        participants: [{ id: 1, name: "Ama Mensah", present: true }],
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "done",
      unresolvedParticipants: ["Ama Mensah"],
      userId,
    });
    const denied = await confirmOwnerContact({
      address: "ama@selithub.test",
      followupKey: key,
      name: "Ama Mensah",
      userId: "00000000-0000-4000-8000-000000000000",
    });
    assert.equal(denied, null);
    const saved = await confirmOwnerContact({
      address: "ama@selithub.test",
      followupKey: key,
      name: "Ama Mensah",
      userId,
    });
    assert.equal(saved?.emails[0], "ama@selithub.test");
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.deepEqual(followup?.unresolvedParticipants, []);
  });

  it("reads mission mail recipients from the send input", () => {
    assert.deepEqual(
      recipientsFromMailPayload({
        contact: "ama@selithub.test",
        input: {
          extra_recipients: ["cc@selithub.test"],
          recipient_email: "ama@selithub.test",
          to: "other@selithub.test, ama@selithub.test",
        },
      }),
      [
        { address: "ama@selithub.test", name: null },
        { address: "cc@selithub.test", name: null },
        { address: "other@selithub.test", name: null },
      ]
    );
  });

  it("confirms one of several unresolved names and leaves the others", async () => {
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-carol-dan-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/carol-dan",
        participants: [
          { id: 1, name: "Carol", present: true },
          { id: 2, name: "Dan", present: true },
        ],
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      status: "done",
      unresolvedParticipants: ["Carol", "Dan"],
      userId,
    });
    await confirmOwnerContact({
      address: "carol@selithub.test",
      followupKey: key,
      name: "Carol",
      userId,
    });
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.deepEqual(followup?.unresolvedParticipants, ["Dan"]);
  });

  it("reads wrapper and cc/bcc recipients from a multi-execute payload", () => {
    assert.deepEqual(
      recipientsFromMailPayload({
        tools: [
          {
            arguments: {
              bcc_emails: ["hidden@selithub.test"],
              cc: "copy@selithub.test",
              recipient_email: "ama@selithub.test",
            },
            tool_slug: "GMAIL_SEND_EMAIL",
          },
        ],
      }),
      [
        { address: "ama@selithub.test", name: null },
        { address: "copy@selithub.test", name: null },
        { address: "hidden@selithub.test", name: null },
      ]
    );
  });

  it("records owner provenance when a recap is approved", async () => {
    setFollowupSendForTests(() => ({
      error: null,
      providerMessageId: "owner-1",
      status: "sent",
    }));
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        body: "Thanks.",
        channel: "email",
        followupRecap: true,
        input: { recipient_email: "ama@selithub.test" },
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:owner-provenance",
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
    const [stored] = await db
      .select()
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(stored?.approvedBy, "owner");
    assert.equal(stored?.approvalReason, "Approved by the owner.");
  });

  it("falls back to the remaining mail account when the drafted one is gone", async () => {
    setMailToolkitForTests("gmail");
    setFollowupSendForTests(null);
    setMailAccountsForTests({
      gmail: [{ id: "ca_personal", label: "Personal" }],
    });
    const calls: { account?: string }[] = [];
    setAppSessionExecuteForTests((_tool, _input, options) => {
      calls.push({ account: options?.account });
      return Promise.resolve({
        data: { id: "fallback-1" },
        resultType: "completed",
      });
    });
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        accountId: "ca_work",
        accountLabel: "Work",
        body: "Thanks.",
        channel: "email",
        input: { recipient_email: "ama@selithub.test" },
        mailbox: "gmail",
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:account-fallback",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await decideApproval(approval.id, { decision: "approved" });
    const outcome = await sendApprovedFollowup({
      approvalId: approval.id,
      userId,
    });
    assert.equal(outcome.status, "sent");
    assert.equal(outcome.accountLabel, "Personal");
    assert.equal(calls[0]?.account, "ca_personal");
    assert.match(outcome.error ?? "", /Sent from Personal/);
    const [stored] = await db
      .select({ payload: missionApproval.payload })
      .from(missionApproval)
      .where(eq(missionApproval.id, approval.id));
    assert.equal(stored?.payload?.accountId, "ca_personal");
    assert.equal(stored?.payload?.accountLabel, "Personal");
  });

  it("fails when the drafted account is gone and no default can be chosen", async () => {
    setMailToolkitForTests("gmail");
    setFollowupSendForTests(null);
    setMailAccountsForTests({
      gmail: [
        { id: "ca_one", label: "One" },
        { id: "ca_two", label: "Two" },
      ],
    });
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: {
        accountId: "ca_gone",
        accountLabel: "Gone",
        body: "Thanks.",
        channel: "email",
        input: { recipient_email: "ama@selithub.test" },
        mailbox: "gmail",
        recipients: [{ address: "ama@selithub.test", name: "Ama" }],
        sourceKey: "meeting:account-missing",
        subject: "Recap",
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "Recap.",
      summary: "Send recap",
      userId,
    });
    await decideApproval(approval.id, { decision: "approved" });
    const outcome = await sendApprovedFollowup({
      approvalId: approval.id,
      userId,
    });
    assert.equal(outcome.status, "failed");
    assert.match(
      outcome.error ?? "",
      /Choose which Gmail account to send from/
    );
  });
});
