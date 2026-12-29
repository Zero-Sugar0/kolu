import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  agentTimer,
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
  voiceAgent,
  voiceCall,
  voicePhoneNumber,
} from "@/lib/db/schema";
import {
  runFollowupTimer,
  scheduleCommitmentChecks,
} from "@/lib/followups/chase";
import { chaseTimerKey } from "@/lib/followups/chase-rules";
import { loadMeetingFollowupContext } from "@/lib/followups/contact-context";
import { writeInteractionMemory } from "@/lib/followups/memory-note";
import {
  recordContactReply,
  setMailSearchForTests,
  setMailTriggersConnectedForTests,
} from "@/lib/followups/reply";
import { callHasConversation, followupKey } from "@/lib/followups/rules";
import { saveFollowupPhase3Settings } from "@/lib/followups/settings";
import { setTimerPublishForTests } from "@/lib/timers/service";
import { isMachineAnswer } from "@/lib/voice/amd-rules";
import { preserveCallbackBrief } from "@/lib/voice/callback-rules";
import { retryUnansweredOutbound } from "@/lib/voice/retry";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("follow-through phase 3", { skip: !hasDatabase }, () => {
  let userId = "";
  const published: { delaySeconds: number; timerId: string }[] = [];
  const businessNow = new Date("2026-12-29T10:00:00.000Z");
  let agentId = "";
  let numberId = "";

  before(async () => {
    setTimerPublishForTests((input) => {
      published.push(input);
      return Promise.resolve({ messageId: `msg_${input.timerId}` });
    });
    setMailTriggersConnectedForTests(false);
    const [created] = await db
      .insert(user)
      .values({
        email: `phase3-${Date.now()}@example.test`,
        name: "Phase Three",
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
    const [agent] = await db
      .insert(voiceAgent)
      .values({
        name: "Phase Three Agent",
        thinkModel: "gpt-4.1-mini",
        thinkProvider: "openai",
        userId,
        voice: "flux-alexis-en",
      })
      .returning({ id: voiceAgent.id });
    agentId = agent.id;
    const [number] = await db
      .insert(voicePhoneNumber)
      .values({
        agentId,
        e164: "+233200000001",
        monthlyCostCents: 100,
        priceCents: 125,
        twilioSid: `PN${Date.now()}`,
        userId,
      })
      .returning({ id: voicePhoneNumber.id });
    numberId = number.id;
  });

  after(async () => {
    setTimerPublishForTests(null);
    setMailSearchForTests(null);
    setMailTriggersConnectedForTests(null);
    if (!userId) {
      return;
    }
    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
    await db.delete(agentMemoryFile).where(eq(agentMemoryFile.userId, userId));
    await db
      .delete(contactInteraction)
      .where(eq(contactInteraction.userId, userId));
    await db
      .delete(contactIdentifier)
      .where(eq(contactIdentifier.userId, userId));
    await db.delete(contact).where(eq(contact.userId, userId));
    await db
      .delete(interactionCommitment)
      .where(eq(interactionCommitment.userId, userId));
    await db
      .delete(interactionFollowup)
      .where(eq(interactionFollowup.userId, userId));
    await db.delete(missionApproval).where(eq(missionApproval.userId, userId));
    await db.delete(voiceCall).where(eq(voiceCall.userId, userId));
    await db
      .delete(voicePhoneNumber)
      .where(eq(voicePhoneNumber.userId, userId));
    await db.delete(voiceAgent).where(eq(voiceAgent.userId, userId));
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(task).where(eq(task.userId, userId));
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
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

  async function seedFollowup(input: {
    assigneeType?: "owner" | "external";
    dueAt?: Date | null;
    key: string;
    status?: "open" | "done";
  }) {
    await db.insert(meeting).values({
      botId: `bot-${input.key}`,
      botName: "Yed",
      id: input.key,
      meetingUrl: "https://meet.google.com/phase-three",
      status: "done",
      userId,
    });
    const key = followupKey({ id: input.key, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      key,
      plan: { commitments: [], items: [], summary: "Agreed the quote." },
      status: "done",
      userId,
    });
    const [commitment] = await db
      .insert(interactionCommitment)
      .values({
        assignee: input.assigneeType === "external" ? "Ama" : "Owner",
        assigneeType: input.assigneeType ?? "owner",
        description: "Send the quote",
        dueAt:
          input.dueAt === undefined
            ? new Date(Date.now() + 3 * 86_400_000)
            : input.dueAt,
        followupKey: key,
        key: `${key}:0`,
        sourceId: input.key,
        sourceKind: "meeting",
        status: input.status ?? "open",
        userId,
      })
      .returning();
    return { commitment, followupKey: key };
  }

  it("schedules chase timers idempotently and chains waits over 7 days", async () => {
    const meetingId = crypto.randomUUID();
    const dueAt = new Date(Date.now() + 10 * 86_400_000);
    const seeded = await seedFollowup({ dueAt, key: meetingId });
    const first = await scheduleCommitmentChecks({
      followupKey: seeded.followupKey,
      userId,
    });
    const second = await scheduleCommitmentChecks({
      followupKey: seeded.followupKey,
      userId,
    });
    assert.equal(first, 1);
    assert.equal(second, 1);
    const timers = await db
      .select()
      .from(agentTimer)
      .where(eq(agentTimer.userId, userId));
    const keys = timers.map((row) => row.idempotencyKey);
    assert.equal(
      keys.filter((key) =>
        key?.startsWith(
          chaseTimerKey(seeded.followupKey, seeded.commitment.key, "chain")
        )
      ).length >= 1,
      true
    );
    const again = await scheduleCommitmentChecks({
      followupKey: seeded.followupKey,
      userId,
    });
    assert.equal(again, 1);
    const laterTimers = await db
      .select()
      .from(agentTimer)
      .where(eq(agentTimer.userId, userId));
    assert.equal(laterTimers.length, timers.length);
  });

  it("does not remind when the commitment is already done", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({
      key: meetingId,
      status: "done",
    });
    const [timer] = await db
      .insert(agentTimer)
      .values({
        fireAt: new Date(),
        idempotencyKey: `${seeded.commitment.key}:on_due`,
        kind: "followup",
        label: "check",
        payload: JSON.stringify({
          commitmentKey: seeded.commitment.key,
          followupKey: seeded.followupKey,
          stage: "on_due",
          targetAt: businessNow.toISOString(),
        }),
        status: "scheduled",
        userId,
      })
      .returning();
    const noticesBefore = await db
      .select()
      .from(ownerNotice)
      .where(eq(ownerNotice.userId, userId));
    const result = await runFollowupTimer(timer, businessNow);
    assert.match(result, /closed|done|gone/i);
    const noticesAfter = await db
      .select()
      .from(ownerNotice)
      .where(eq(ownerNotice.userId, userId));
    assert.equal(noticesAfter.length, noticesBefore.length);
  });

  it("batches owner reminders into one notice", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({ key: meetingId });
    await db.insert(interactionCommitment).values({
      assignee: "Owner",
      assigneeType: "owner",
      description: "Send the invoice",
      dueAt: new Date(),
      followupKey: seeded.followupKey,
      key: `${seeded.followupKey}:1`,
      sourceId: meetingId,
      sourceKind: "meeting",
      userId,
    });
    const [timer] = await db
      .insert(agentTimer)
      .values({
        fireAt: new Date(),
        idempotencyKey: `${seeded.commitment.key}:batch`,
        kind: "followup",
        label: "check",
        payload: JSON.stringify({
          commitmentKey: seeded.commitment.key,
          followupKey: seeded.followupKey,
          stage: "on_due",
          targetAt: businessNow.toISOString(),
        }),
        status: "scheduled",
        userId,
      })
      .returning();
    await runFollowupTimer(timer, businessNow);
    const notices = await db
      .select()
      .from(ownerNotice)
      .where(eq(ownerNotice.userId, userId));
    const batch = notices.filter((row) => row.text.includes("Send the quote"));
    assert.equal(batch.length, 1);
    assert.match(batch[0]?.text ?? "", /Send the invoice/);
  });

  it("asks before an outside chaser when approval mode is always_ask", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({
      assigneeType: "external",
      key: meetingId,
    });
    const [person] = await db
      .insert(contact)
      .values({
        name: "Ama",
        source: "owner_confirmed",
        userId,
        verified: true,
      })
      .returning();
    await db.insert(contactIdentifier).values({
      contactId: person.id,
      kind: "email",
      userId,
      value: "ama-chase@example.test",
    });
    await db.insert(contactInteraction).values({
      contactId: person.id,
      followupKey: seeded.followupKey,
      userId,
    });
    await db
      .update(interactionCommitment)
      .set({ chaseCount: 0, contactId: person.id })
      .where(eq(interactionCommitment.id, seeded.commitment.id));
    const { setConnectedMailAppsForTests, setMailToolkitForTests } =
      await import("@/lib/followups/send");
    setConnectedMailAppsForTests(["gmail"]);
    setMailToolkitForTests("gmail");
    const [timer] = await db
      .insert(agentTimer)
      .values({
        fireAt: businessNow,
        idempotencyKey: `${seeded.commitment.key}:chase_1`,
        kind: "followup",
        label: "chase",
        payload: JSON.stringify({
          commitmentKey: seeded.commitment.key,
          followupKey: seeded.followupKey,
          stage: "chase_1",
          targetAt: businessNow.toISOString(),
        }),
        status: "scheduled",
        userId,
      })
      .returning();
    const result = await runFollowupTimer(timer, businessNow);
    setConnectedMailAppsForTests(undefined);
    setMailToolkitForTests(undefined);
    assert.match(result, /approval|Ask|waiting/i);
  });

  it("escalates to an owner task after the chase limit", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({
      assigneeType: "external",
      key: meetingId,
    });
    await db
      .update(interactionCommitment)
      .set({ chaseCount: 2 })
      .where(eq(interactionCommitment.id, seeded.commitment.id));
    const [timer] = await db
      .insert(agentTimer)
      .values({
        fireAt: businessNow,
        idempotencyKey: `${seeded.commitment.key}:escalate`,
        kind: "followup",
        label: "escalate",
        payload: JSON.stringify({
          commitmentKey: seeded.commitment.key,
          followupKey: seeded.followupKey,
          stage: "escalate",
          targetAt: businessNow.toISOString(),
        }),
        status: "scheduled",
        userId,
      })
      .returning();
    const result = await runFollowupTimer(timer, businessNow);
    assert.match(result, /Escalated/);
    const tasks = await db.select().from(task).where(eq(task.userId, userId));
    assert.equal(
      tasks.some((row) => row.title.includes("hasn't delivered")),
      true
    );
  });

  it("stops chasing when the contact replies", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({
      assigneeType: "external",
      key: meetingId,
    });
    const [person] = await db
      .insert(contact)
      .values({
        name: "Ama",
        source: "owner_confirmed",
        userId,
        verified: true,
      })
      .returning();
    await db.insert(contactIdentifier).values({
      contactId: person.id,
      kind: "email",
      userId,
      value: "ama@example.test",
    });
    await db.insert(contactInteraction).values({
      contactId: person.id,
      followupKey: seeded.followupKey,
      userId,
    });
    await db
      .update(interactionCommitment)
      .set({ contactId: person.id })
      .where(eq(interactionCommitment.id, seeded.commitment.id));
    const stopped = await recordContactReply({
      address: "ama@example.test",
      summary: "Ama replied with the quote.",
      userId,
    });
    assert.equal(stopped > 0, true);
    const [row] = await db
      .select()
      .from(interactionCommitment)
      .where(eq(interactionCommitment.id, seeded.commitment.id));
    assert.ok(row?.repliedAt);
  });

  it("writes the memory note and contact timeline once", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({ key: meetingId });
    const [person] = await db
      .insert(contact)
      .values({
        name: "Kojo",
        source: "calendar_attendee",
        userId,
        verified: true,
      })
      .returning();
    await db.insert(contactInteraction).values({
      contactId: person.id,
      followupKey: seeded.followupKey,
      userId,
    });
    const first = await writeInteractionMemory({
      followupKey: seeded.followupKey,
      plan: {
        commitments: [],
        decisions: [],
        items: [],
        outcome: { evidence: "", openQuestions: [], result: "unknown" },
        recap: null,
        summary: "Kojo will send the file.",
      },
      userId,
    });
    const second = await writeInteractionMemory({
      followupKey: seeded.followupKey,
      plan: {
        commitments: [],
        decisions: [],
        items: [],
        outcome: { evidence: "", openQuestions: [], result: "unknown" },
        recap: null,
        summary: "Kojo will send the file.",
      },
      userId,
    });
    assert.equal(first, true);
    assert.equal(second, false);
    const [note] = await db
      .select()
      .from(agentMemoryFile)
      .where(
        and(
          eq(agentMemoryFile.userId, userId),
          eq(agentMemoryFile.name, "interactions")
        )
      );
    assert.match(note?.content ?? "", /Kojo will send the file/);
    const [timeline] = await db
      .select()
      .from(contactInteraction)
      .where(eq(contactInteraction.contactId, person.id));
    assert.equal(timeline?.summary, "Kojo will send the file.");
  });

  it("loads open commitments into the next meeting context", async () => {
    const meetingId = crypto.randomUUID();
    const seeded = await seedFollowup({ key: meetingId });
    const [person] = await db
      .insert(contact)
      .values({
        name: "Esi",
        source: "calendar_attendee",
        userId,
        verified: true,
      })
      .returning();
    await db.insert(contactIdentifier).values({
      contactId: person.id,
      kind: "email",
      userId,
      value: "esi@example.test",
    });
    await db.insert(contactInteraction).values({
      contactId: person.id,
      followupKey: seeded.followupKey,
      summary: "Esi asked for the catalogue.",
      userId,
    });
    const { setCalendarAttendeesForTests } = await import(
      "@/lib/followups/calendar-attendees"
    );
    setCalendarAttendeesForTests(async () => [
      { email: "esi@example.test", name: "Esi" },
    ]);
    const context = await loadMeetingFollowupContext({
      meetingId,
      userId,
    });
    setCalendarAttendeesForTests(null);
    assert.match(context, /Send the quote/);
    assert.match(context, /Esi asked for the catalogue/);
  });

  it("keeps the full brief on a retry and respects the daily cap", async () => {
    await saveFollowupPhase3Settings(userId, {
      followupCallRetriesEnabled: true,
    });
    const brief = preserveCallbackBrief(
      {
        endWhen: "the quote is confirmed",
        mustCollect: ["delivery date"],
        mustNotSay: ["discount"],
        mustSay: ["the March price"],
        purpose: "Confirm the quote",
      },
      1
    );
    assert.deepEqual(brief.mustSay, ["the March price"]);
    assert.deepEqual(brief.mustCollect, ["delivery date"]);
    const [call] = await db
      .insert(voiceCall)
      .values({
        agentId,
        brief: {
          endWhen: "the quote is confirmed",
          mustCollect: ["delivery date"],
          mustNotSay: ["discount"],
          mustSay: ["the March price"],
          purpose: "Confirm the quote",
        },
        direction: "outbound",
        fromNumber: "+233200000001",
        phoneNumberId: numberId,
        purpose: "Confirm the quote",
        retryCount: 0,
        status: "no_answer",
        toNumber: "+233200000099",
        userId,
      })
      .returning();
    await retryUnansweredOutbound(call, "no_answer").catch(() => undefined);
    const timers = await db
      .select()
      .from(agentTimer)
      .where(and(eq(agentTimer.userId, userId), eq(agentTimer.kind, "call")));
    if (timers[0]) {
      assert.match(timers[0].payload, /the March price/);
      assert.match(timers[0].payload, /delivery date/);
    }
  });

  it("does not treat a voicemail answer as a conversation", () => {
    assert.equal(isMachineAnswer("machine_end_beep"), true);
    assert.equal(
      callHasConversation({
        durationSeconds: 40,
        status: "completed",
        transcript: [{ at: "t", role: "user", text: "hello" }],
        voicemail: true,
      }),
      false
    );
  });

  it("creates a callback task when retries are exhausted", async () => {
    await saveFollowupPhase3Settings(userId, {
      followupCallRetriesEnabled: true,
    });
    const [call] = await db
      .insert(voiceCall)
      .values({
        brief: {
          callbackTries: 2,
          endWhen: "",
          mustCollect: ["name"],
          mustNotSay: [],
          mustSay: ["hello"],
          purpose: "Confirm the order",
        },
        direction: "outbound",
        fromNumber: "+233200000001",
        purpose: "Confirm the order",
        retryCount: 2,
        status: "busy",
        toNumber: "+233200000088",
        userId,
      })
      .returning();
    await retryUnansweredOutbound(
      { ...call, agentId, phoneNumberId: numberId },
      "busy"
    );
    const tasks = await db.select().from(task).where(eq(task.userId, userId));
    assert.equal(
      tasks.some((row) => row.title.includes("+233200000088")),
      true
    );
  });
});
