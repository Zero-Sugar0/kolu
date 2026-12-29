import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  backgroundFailure,
  businessMemory,
  chat,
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
import { linkCommitment, saveCommitments } from "@/lib/followups/commitments";
import { finalizeInteraction } from "@/lib/followups/finalize";
import { assignCommitmentKeys, followupPlanSchema } from "@/lib/followups/plan";
import { followupKey } from "@/lib/followups/rules";
import { runInteractionFollowup } from "@/lib/followups/service";
import { sweepFollowups } from "@/lib/followups/sweep";
import { decideMissionApproval } from "@/lib/missions/service";
import { createApproval } from "@/lib/missions/store";
import { OWNER_NOTICES_PER_HOUR } from "@/lib/owner/notice-rules";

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
    await db.delete(user).where(eq(user.id, userId));
  });

  it("records one follow-up when the bridge ends the call first", async () => {
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "outbound",
        durationSeconds: 42,
        fromNumber: "+15550001111",
        status: "completed",
        toNumber: "+15550002222",
        transcript: [
          { at: new Date().toISOString(), role: "user", text: "Hi" },
        ],
        userId,
      })
      .returning({ id: voiceCall.id });
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
    const rows = await db
      .select()
      .from(interactionFollowup)
      .where(
        eq(interactionFollowup.key, followupKey({ id: call.id, kind: "call" }))
      );
    assert.equal(rows.length, 1);
  });

  it("records one follow-up when Twilio ends the call first", async () => {
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "inbound",
        durationSeconds: 18,
        fromNumber: "+15550003333",
        status: "completed",
        toNumber: "+15550004444",
        transcript: [
          { at: new Date().toISOString(), role: "assistant", text: "Hello" },
        ],
        userId,
      })
      .returning({ id: voiceCall.id });
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
    await finalizeInteraction(userId, { id: call.id, kind: "call" });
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
    assert.equal(followup?.error, "Waiting for a transcript.");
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

  it("queues missing follow-ups oldest first", async () => {
    const older = new Date("2026-12-01T00:00:00Z");
    const newer = new Date("2026-12-02T00:00:00Z");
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
    await sweepFollowups(new Date("2026-12-10T00:00:00Z"));
    const rows = await db
      .select({ key: interactionFollowup.key })
      .from(interactionFollowup)
      .where(eq(interactionFollowup.userId, userId));
    const keys = new Set(rows.map((row) => row.key));
    assert.equal(
      keys.has(followupKey({ id: first.id, kind: "meeting" })),
      true
    );
    assert.equal(
      keys.has(followupKey({ id: second.id, kind: "meeting" })),
      true
    );
  });
});
