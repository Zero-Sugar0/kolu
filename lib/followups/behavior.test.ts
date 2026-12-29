import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  agentTimer,
  backgroundFailure,
  businessMemory,
  chat,
  interactionCommitment,
  interactionFollowup,
  meeting,
  message,
  mission,
  missionApproval,
  ownerNotice,
  task,
  user,
  voiceAccount,
  voiceCall,
} from "@/lib/db/schema";
import { linkCommitment, saveCommitments } from "@/lib/followups/commitments";
import { finalizeInteraction } from "@/lib/followups/finalize";
import { LEASE_MS } from "@/lib/followups/lease";
import { assignCommitmentKeys, followupPlanSchema } from "@/lib/followups/plan";
import { loadFollowupsTab } from "@/lib/followups/query";
import {
  followupKey,
  NO_CONVERSATION_REASON,
  NO_TRANSCRIPT_REASON,
  WAITING_TRANSCRIPT_REASON,
} from "@/lib/followups/rules";
import { runInteractionFollowup } from "@/lib/followups/service";
import { sweepFollowups } from "@/lib/followups/sweep";
import { SWEEP_PAGE_SIZE } from "@/lib/followups/sweep-rules";
import { plannerAllowsAction } from "@/lib/missions/planner";
import { DEFAULT_MISSION_RULES } from "@/lib/missions/rules";
import { decideMissionApproval } from "@/lib/missions/service";
import { createApproval } from "@/lib/missions/store";
import { OWNER_NOTICES_PER_HOUR } from "@/lib/owner/notice-rules";
import { encryptSecret } from "@/lib/voice/crypto";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("follow-through behaviour", { skip: !hasDatabase }, () => {
  let userId = "";

  before(async () => {
    const [created] = await db
      .insert(user)
      .values({
        email: `follow-through-${Date.now()}@example.test`,
        name: "Follow Through",
      })
      .returning({ id: user.id });
    userId = created.id;
  });

  after(async () => {
    if (!userId) {
      return;
    }
    await db
      .delete(interactionCommitment)
      .where(eq(interactionCommitment.userId, userId));
    await db
      .delete(interactionFollowup)
      .where(eq(interactionFollowup.userId, userId));
    await db.delete(missionApproval).where(eq(missionApproval.userId, userId));
    await db.delete(voiceCall).where(eq(voiceCall.userId, userId));
    await db.delete(voiceAccount).where(eq(voiceAccount.userId, userId));
    await db.delete(mission).where(eq(mission.userId, userId));
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(task).where(eq(task.userId, userId));
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    await db
      .delete(backgroundFailure)
      .where(eq(backgroundFailure.userId, userId));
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

  it("records one follow-up when the bridge ends the call first", async () => {
    const account = await ensureVoiceAccount(userId);
    const [call] = await db
      .insert(voiceCall)
      .values({
        claimedAt: new Date(),
        direction: "outbound",
        fromNumber: "+15550001111",
        status: "in_progress",
        toNumber: "+15550002222",
        transcript: [
          { at: new Date().toISOString(), role: "user", text: "Hi" },
        ],
        twilioSid: `CA-bridge-${Date.now()}`,
        userId,
      })
      .returning({ id: voiceCall.id, twilioSid: voiceCall.twilioSid });
    const { endCall } = await import("@/lib/voice/bridge");
    await endCall({
      callId: call.id,
      durationSeconds: 42,
      endedReason: "completed",
    });
    await postTwilioStatus(account, call.twilioSid ?? "", "42");
    const rows = await db
      .select()
      .from(interactionFollowup)
      .where(
        eq(interactionFollowup.key, followupKey({ id: call.id, kind: "call" }))
      );
    assert.equal(rows.length, 1);
  });

  it("records one follow-up when Twilio ends the call first", async () => {
    const account = await ensureVoiceAccount(userId);
    const [call] = await db
      .insert(voiceCall)
      .values({
        claimedAt: new Date(),
        direction: "inbound",
        fromNumber: "+15550003333",
        status: "in_progress",
        toNumber: "+15550004444",
        transcript: [
          { at: new Date().toISOString(), role: "assistant", text: "Hello" },
        ],
        twilioSid: `CA-twilio-${Date.now()}`,
        userId,
      })
      .returning({ id: voiceCall.id, twilioSid: voiceCall.twilioSid });
    await postTwilioStatus(account, call.twilioSid ?? "", "18");
    const { endCall } = await import("@/lib/voice/bridge");
    await endCall({
      callId: call.id,
      durationSeconds: 18,
      endedReason: "completed",
    });
    const rows = await db
      .select()
      .from(interactionFollowup)
      .where(
        eq(interactionFollowup.key, followupKey({ id: call.id, kind: "call" }))
      );
    assert.equal(rows.length, 1);
  });

  it("records a waiting follow-up when a finished meeting has no transcript", async () => {
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-empty-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/empty",
        status: "done",
        transcript: [],
        userId,
      })
      .returning({ id: meeting.id });
    await finalizeInteraction(userId, { id: row.id, kind: "meeting" });
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(
        eq(
          interactionFollowup.key,
          followupKey({ id: row.id, kind: "meeting" })
        )
      );
    assert.equal(followup?.error, WAITING_TRANSCRIPT_REASON);
    const tab = await loadFollowupsTab({
      page: 1,
      selectedKey: followupKey({ id: row.id, kind: "meeting" }),
      userId,
    });
    assert.equal(tab.selected?.skipReason, WAITING_TRANSCRIPT_REASON);
  });

  it("links a created task to the exact commitment key", async () => {
    const source = { id: "link-test", kind: "meeting" as const };
    const key = followupKey(source);
    await db
      .insert(interactionFollowup)
      .values({ key, status: "done", userId });
    const plan = assignCommitmentKeys(
      followupPlanSchema.parse({
        items: [
          {
            channel: null,
            contact: null,
            details: "",
            draft: null,
            dueAt: null,
            kind: "task",
            owner: "Derek",
            title: "Send the policy",
          },
        ],
        summary: "Agreed.",
      }),
      key
    );
    await saveCommitments({
      commitments: plan.commitments,
      source,
      userId,
    });
    const [created] = await db
      .insert(task)
      .values({
        idempotencyKey: `${key}:task:0`,
        title: "Send the policy",
        userId,
      })
      .returning({ id: task.id });
    await linkCommitment({
      commitmentKeys: [plan.items[0]?.commitmentKey ?? ""],
      followupKey: key,
      taskId: created.id,
      userId,
    });
    const [commitment] = await db
      .select()
      .from(interactionCommitment)
      .where(
        and(
          eq(interactionCommitment.userId, userId),
          eq(interactionCommitment.key, plan.items[0]?.commitmentKey ?? "")
        )
      );
    assert.equal(commitment?.taskId, created.id);
  });

  it("creates an owner task when a follow-up draft is approved", async () => {
    const approval = await createApproval({
      action: "send_followup",
      missionId: null,
      payload: { contact: "Pat", draft: "Thanks for the call." },
      reason: "Draft for Pat. Nothing is sent until you approve.",
      summary: "Message Pat",
      userId,
    });
    const decided = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.equal(
      decided && "carriedOut" in decided ? decided.carriedOut : undefined,
      false
    );
    assert.match(decided?.decisionNote ?? "", /added a task for you to send/);
    const [ownerTask] = await db
      .select()
      .from(task)
      .where(
        and(
          eq(task.userId, userId),
          eq(task.idempotencyKey, `approval:${approval.id}:owner-send`)
        )
      );
    assert.equal(ownerTask?.title, "Send this follow-up to Pat");
    assert.equal(ownerTask?.description, "Thanks for the call.");
  });

  it("keeps a skip-path digest pending when delivery is deferred", async () => {
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-skip-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/skip",
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u1",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Pat",
            startSeconds: 0,
            text: "Thanks.",
          },
        ],
        updatedAt: new Date(Date.now() - 5 * 60_000),
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db
      .insert(interactionFollowup)
      .values({ key, status: "queued", userId });
    await db.insert(ownerNotice).values(
      Array.from({ length: OWNER_NOTICES_PER_HOUR }, (_, index) => ({
        delivered: "chat" as const,
        text: `Earlier notice ${index}`,
        userId,
      }))
    );
    await runInteractionFollowup(key).catch(() => undefined);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.status, "queued");
    assert.notEqual(followup?.status, "done");
  });

  it("pages missing follow-ups oldest first without starving later rows", async () => {
    const now = new Date();
    const older = new Date(now.getTime() - 3 * 60 * 60 * 1000);
    const newer = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const [first] = await db
      .insert(meeting)
      .values({
        botId: `bot-old-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/old",
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-old",
            participantId: 1,
            receivedAt: older.toISOString(),
            speaker: "Pat",
            startSeconds: 0,
            text: "Older.",
          },
        ],
        updatedAt: older,
        userId,
      })
      .returning({ id: meeting.id });
    const [second] = await db
      .insert(meeting)
      .values({
        botId: `bot-new-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/new",
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-new",
            participantId: 1,
            receivedAt: newer.toISOString(),
            speaker: "Pat",
            startSeconds: 0,
            text: "Newer.",
          },
        ],
        updatedAt: newer,
        userId,
      })
      .returning({ id: meeting.id });
    const extraIds: string[] = [];
    for (let index = 0; index < SWEEP_PAGE_SIZE; index += 1) {
      const stamp = new Date(now.getTime() - (90 - index) * 60_000);
      // biome-ignore lint/performance/noAwaitInLoops: each paging fixture is inserted in order
      const [created] = await db
        .insert(meeting)
        .values({
          botId: `bot-page-${Date.now()}-${index}`,
          botName: "Yed",
          meetingUrl: `https://meet.example/page-${index}`,
          status: "done",
          transcript: [
            {
              endSeconds: 2,
              id: `u-page-${index}`,
              participantId: 1,
              receivedAt: stamp.toISOString(),
              speaker: "Pat",
              startSeconds: 0,
              text: "Page.",
            },
          ],
          updatedAt: stamp,
          userId,
        })
        .returning({ id: meeting.id });
      extraIds.push(created.id);
    }
    const lookback = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const eligible = await db
      .select({
        id: meeting.id,
        transcript: meeting.transcript,
        updatedAt: meeting.updatedAt,
      })
      .from(meeting)
      .where(
        and(
          inArray(meeting.status, ["done", "fatal"]),
          gt(meeting.updatedAt, lookback),
          sql`jsonb_array_length(COALESCE((${meeting.transcript})::jsonb, '[]'::jsonb)) > 0`,
          sql`NOT EXISTS (
            SELECT 1 FROM "InteractionFollowup"
            WHERE "InteractionFollowup"."key" = 'meeting:' || ${meeting.id}::text
          )`
        )
      )
      .orderBy(asc(meeting.updatedAt));
    assert.equal(eligible.length > SWEEP_PAGE_SIZE, true);
    await sweepFollowups(now);
    const afterFirst = await db
      .select({ key: interactionFollowup.key })
      .from(interactionFollowup);
    const firstKeys = new Set(afterFirst.map((row) => row.key));
    for (const row of eligible.slice(0, SWEEP_PAGE_SIZE)) {
      assert.equal(
        firstKeys.has(followupKey({ id: row.id, kind: "meeting" })),
        true
      );
    }
    const next = eligible.at(SWEEP_PAGE_SIZE);
    assert.equal(
      firstKeys.has(followupKey({ id: next?.id ?? "", kind: "meeting" })),
      false
    );
    const passes = Math.ceil(eligible.length / SWEEP_PAGE_SIZE) + 1;
    for (let pass = 0; pass < passes; pass += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: later sweep pages recover remaining rows
      await sweepFollowups(now);
    }
    const rows = await db
      .select({ key: interactionFollowup.key })
      .from(interactionFollowup);
    const keys = new Set(rows.map((row) => row.key));
    for (const row of eligible) {
      assert.equal(
        keys.has(followupKey({ id: row.id, kind: "meeting" })),
        true
      );
    }
    assert.equal(
      keys.has(followupKey({ id: first.id, kind: "meeting" })),
      true
    );
    assert.equal(
      keys.has(followupKey({ id: second.id, kind: "meeting" })),
      true
    );
  });

  it("reopens a no-conversation skip once the call later has a duration", async () => {
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "outbound",
        durationSeconds: 0,
        fromNumber: "+15550005555",
        status: "completed",
        toNumber: "+15550006666",
        userId,
      })
      .returning({ id: voiceCall.id });
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
    const key = followupKey({ id: call.id, kind: "call" });
    const [skipped] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(skipped?.status, "done");
    assert.equal(skipped?.error, NO_CONVERSATION_REASON);
    await db
      .update(voiceCall)
      .set({ durationSeconds: 45 })
      .where(eq(voiceCall.id, call.id));
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
    const reopened = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(reopened.length, 1);
    assert.notEqual(reopened[0]?.error, NO_CONVERSATION_REASON);
    assert.equal(
      reopened[0]?.status === "queued" || reopened[0]?.status === "failed",
      true
    );
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    await db
      .update(interactionFollowup)
      .set({ error: null, status: "queued", updatedAt: new Date() })
      .where(eq(interactionFollowup.key, key));
    await runInteractionFollowup(key).catch(() => undefined);
    const [afterRun] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.notEqual(afterRun?.error, NO_CONVERSATION_REASON);
    if (afterRun?.status !== "queued") {
      assert.equal(await runInteractionFollowup(key), "skipped");
    }
  });

  it("runs a reopened follow-up when a duration-0 call later has a transcript", async () => {
    await assertReopenedCallRuns(userId, {
      transcript: [
        {
          at: new Date().toISOString(),
          role: "user",
          text: "Please call back.",
        },
      ],
    });
  });

  it("runs a reopened follow-up when a duration-0 call later has messages", async () => {
    await assertReopenedCallRuns(userId, {
      messages: [
        {
          at: new Date().toISOString(),
          callbackNumber: "+15550007777",
          callerName: "Pat",
          reason: "Asked for a callback",
        },
      ],
    });
  });

  it("finalizes a duration-0 Twilio callback when the call has a transcript", async () => {
    const account = await ensureVoiceAccount(userId);
    const [call] = await db
      .insert(voiceCall)
      .values({
        claimedAt: new Date(),
        direction: "inbound",
        durationSeconds: 0,
        fromNumber: "+15550008888",
        status: "in_progress",
        toNumber: "+15550009999",
        transcript: [
          { at: new Date().toISOString(), role: "user", text: "Hello" },
        ],
        twilioSid: `CA-zero-${Date.now()}`,
        userId,
      })
      .returning({ id: voiceCall.id, twilioSid: voiceCall.twilioSid });
    await postTwilioStatus(account, call.twilioSid ?? "", "0");
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(
        eq(interactionFollowup.key, followupKey({ id: call.id, kind: "call" }))
      );
    assert.equal(Boolean(followup), true);
    assert.notEqual(followup?.error, NO_CONVERSATION_REASON);
  });

  it("republishes a stale waiting-transcript row whose job was lost", async () => {
    const stale = new Date(Date.now() - LEASE_MS - 60_000);
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-stale-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/stale",
        status: "done",
        transcript: [],
        updatedAt: stale,
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      error: WAITING_TRANSCRIPT_REASON,
      key,
      status: "queued",
      updatedAt: stale,
      userId,
    });
    await sweepFollowups(new Date());
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.status, "queued");
    assert.equal(followup?.error, WAITING_TRANSCRIPT_REASON);
    assert.equal((followup?.updatedAt.getTime() ?? 0) > stale.getTime(), true);
    assert.equal(followup?.lastSweptAt instanceof Date, true);
  });

  it("holds a follow-up send through the planner when decisions are enabled", async () => {
    const previous = process.env.DECISIONS_ENABLED;
    process.env.DECISIONS_ENABLED = "1";
    const [row] = await db
      .insert(mission)
      .values({
        goal: "Send the follow-up",
        rules: { ...DEFAULT_MISSION_RULES, holdExternalSends: true },
        title: "Follow-up send",
        userId,
      })
      .returning();
    try {
      const allowed = await plannerAllowsAction({
        action: "send_followup",
        events: [],
        input: { to: "pat@example.test" },
        mission: row,
        name: "sendEmail",
      });
      assert.equal(allowed, false);
    } finally {
      if (previous === undefined) {
        process.env.DECISIONS_ENABLED = previous;
      } else {
        process.env.DECISIONS_ENABLED = previous;
      }
    }
  });

  it("closes an empty transcript as no transcript captured after 24 hours", async () => {
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    const endedAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-wait-${Date.now()}`,
        botName: "Yed",
        endedAt,
        meetingUrl: "https://meet.example/wait",
        status: "done",
        transcript: [],
        updatedAt: endedAt,
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      createdAt: endedAt,
      error: WAITING_TRANSCRIPT_REASON,
      key,
      status: "queued",
      userId,
    });
    await db.insert(chat).values({
      createdAt: new Date(),
      title: "Follow-up digest",
      userId,
    });
    await runInteractionFollowup(key).catch(() => undefined);
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.status, "done");
    assert.equal(followup?.error, NO_TRANSCRIPT_REASON);
  });

  it("leaves an exhausted failure failed and does not alert again", async () => {
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-fail-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/fail",
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-fail",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Pat",
            startSeconds: 0,
            text: "Thanks.",
          },
        ],
        userId,
      })
      .returning({ id: meeting.id });
    const key = followupKey({ id: row.id, kind: "meeting" });
    await db.insert(interactionFollowup).values({
      attempts: 5,
      error: "Follow-up failed.",
      key,
      status: "failed",
      userId,
    });
    const noticesBefore = await db
      .select({ id: ownerNotice.id })
      .from(ownerNotice)
      .where(eq(ownerNotice.userId, userId));
    await sweepFollowups(new Date());
    await sweepFollowups(new Date());
    const [followup] = await db
      .select()
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    assert.equal(followup?.status, "failed");
    assert.equal(followup?.attempts, 5);
    const noticesAfter = await db
      .select({ id: ownerNotice.id, text: ownerNotice.text })
      .from(ownerNotice)
      .where(eq(ownerNotice.userId, userId));
    assert.equal(noticesAfter.length, noticesBefore.length);
    assert.equal(
      noticesAfter.some((notice) => notice.text.includes("stopped after")),
      false
    );
  });

  it("backfills commitment keys for a plan saved before keys existed", async () => {
    const [legacyMeeting] = await db
      .insert(meeting)
      .values({
        botId: `bot-legacy-${Date.now()}`,
        botName: "Yed",
        meetingUrl: "https://meet.example/legacy",
        status: "done",
        transcript: [
          {
            endSeconds: 2,
            id: "u-legacy",
            participantId: 1,
            receivedAt: new Date().toISOString(),
            speaker: "Pat",
            startSeconds: 0,
            text: "Thanks.",
          },
        ],
        userId,
      })
      .returning({ id: meeting.id });
    const source = { id: legacyMeeting.id, kind: "meeting" as const };
    const key = followupKey(source);
    const plan = followupPlanSchema.parse({
      items: [
        {
          channel: null,
          contact: null,
          details: "",
          draft: null,
          dueAt: null,
          kind: "task",
          owner: "Derek",
          title: "Send the policy",
        },
      ],
      summary: "Agreed.",
    });
    await db.insert(interactionFollowup).values({
      completedSteps: [0],
      key,
      plan,
      startedSteps: [0],
      status: "done",
      userId,
    });
    const [created] = await db
      .insert(task)
      .values({
        idempotencyKey: `${key}:task:0`,
        status: "done",
        title: "Send the policy",
        userId,
      })
      .returning({ id: task.id });
    await saveCommitments({
      commitments: [
        {
          assignee: "Derek",
          assigneeType: "owner",
          description: "Send the policy",
          dueAt: null,
          evidenceQuote: null,
          priority: "medium",
        },
      ],
      source,
      userId,
    });
    await linkCommitment({
      commitmentKeys: [`${key}:0`],
      followupKey: key,
      taskId: created.id,
      userId,
    });
    const tab = await loadFollowupsTab({
      page: 1,
      selectedKey: key,
      userId,
    });
    assert.equal(tab.selected?.items[0]?.state, "done");
    const [stored] = await db
      .select({ plan: interactionFollowup.plan })
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key));
    const storedPlan = followupPlanSchema.parse(stored?.plan);
    assert.equal(storedPlan.items[0]?.commitmentKey, `${key}:0`);
  });
});

async function assertReopenedCallRuns(
  ownerId: string,
  content: {
    messages?: {
      at: string;
      callbackNumber: string | null;
      callerName: string;
      reason: string;
    }[];
    transcript?: { at: string; role: "assistant" | "user"; text: string }[];
  }
) {
  const [call] = await db
    .insert(voiceCall)
    .values({
      direction: "outbound",
      durationSeconds: 0,
      fromNumber: "+15550001112",
      status: "completed",
      toNumber: "+15550002223",
      userId: ownerId,
    })
    .returning({ id: voiceCall.id });
  await finalizeInteraction(ownerId, { id: call.id, kind: "call" });
  const key = followupKey({ id: call.id, kind: "call" });
  await db
    .update(voiceCall)
    .set({
      messages: content.messages ?? [],
      transcript: content.transcript ?? [],
    })
    .where(eq(voiceCall.id, call.id));
  await sweepFollowups(new Date());
  const [reopened] = await db
    .select()
    .from(interactionFollowup)
    .where(eq(interactionFollowup.key, key));
  assert.notEqual(reopened?.error, NO_CONVERSATION_REASON);
  await db.delete(ownerNotice).where(eq(ownerNotice.userId, ownerId));
  await db
    .update(interactionFollowup)
    .set({ error: null, status: "queued", updatedAt: new Date() })
    .where(eq(interactionFollowup.key, key));
  await runInteractionFollowup(key).catch(() => undefined);
  const [afterRun] = await db
    .select()
    .from(interactionFollowup)
    .where(eq(interactionFollowup.key, key));
  assert.notEqual(afterRun?.error, "The meeting or call is no longer due.");
  assert.notEqual(afterRun?.error, NO_CONVERSATION_REASON);
  if (content.messages && content.messages.length > 0) {
    assert.notEqual(
      afterRun?.error,
      "There was no transcript, call messages, or meeting chat to follow up on."
    );
    assert.notEqual(
      afterRun?.error,
      "The transcript was empty, so there was nothing to follow up on."
    );
  }
}

async function ensureVoiceAccount(ownerId: string) {
  process.env.VOICE_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");
  const [existing] = await db
    .select()
    .from(voiceAccount)
    .where(eq(voiceAccount.userId, ownerId))
    .limit(1);
  if (existing) {
    return existing;
  }
  const [created] = await db
    .insert(voiceAccount)
    .values({
      twilioAccountSid: `AC${Date.now()}`,
      twilioAuthTokenEnc: encryptSecret("test-twilio-token"),
      userId: ownerId,
    })
    .returning();
  return created;
}

async function postTwilioStatus(
  account: { twilioAccountSid: string },
  callSid: string,
  duration: string
) {
  const params = {
    AccountSid: account.twilioAccountSid,
    CallDuration: duration,
    CallSid: callSid,
    CallStatus: "completed",
  };
  const url = "https://app.example/api/voice/status";
  const data = Object.keys(params)
    .sort()
    .reduce(
      (acc, key) => acc + key + (params[key as keyof typeof params] ?? ""),
      url
    );
  const signature = createHmac("sha1", "test-twilio-token")
    .update(Buffer.from(data, "utf-8"))
    .digest("base64");
  const { handleStatusCallback } = await import("@/lib/voice/status");
  const result = await handleStatusCallback({
    params,
    signature,
    url,
  });
  assert.equal(result.ok, true);
}
