import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user, voiceCall } from "@/lib/db/schema";
import {
  callAllowsDoNotCall,
  handleStopCalling,
} from "@/lib/voice/stop-calling-handle";
import { appendTurns, getCallById } from "@/lib/voice/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

async function makeCall() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email)
    VALUES (${`stop-call-${Date.now()}-${Math.random()}@example.test`})
    RETURNING id
  `)) as unknown as { id: string }[];
  const userId = rows[0]?.id;
  if (!userId) {
    throw new Error("Could not create the test user.");
  }
  const [call] = await db
    .insert(voiceCall)
    .values({
      direction: "inbound",
      fromNumber: "+15555550100",
      status: "in_progress",
      toNumber: "+15555550199",
      userId,
    })
    .returning();
  if (!call) {
    throw new Error("Could not create the test call.");
  }
  return call;
}

describe("stop-calling confirmation flow", { skip: !hasDatabase }, () => {
  it("asks once, keeps one extra turn, and hangs up only after a yes", async () => {
    const call = await makeCall();
    await appendTurns(call.id, [
      {
        at: new Date().toISOString(),
        role: "user",
        text: "Please remove me.",
      },
    ]);
    const asked = await handleStopCalling({
      callId: call.id,
      turns: [{ role: "user", text: "Please remove me." }],
    });
    assert.equal(
      asked.ask,
      "Just to check, would you like us to stop calling you?"
    );
    const pending = await getCallById(call.id);
    assert.equal(pending?.stopCallingConfirmPending, 2);
    assert.equal(pending ? callAllowsDoNotCall(pending) : true, false);

    const assistantOnly = await handleStopCalling({
      callId: call.id,
      turns: [{ role: "assistant", text: "One moment." }],
    });
    assert.equal(assistantOnly.ask, null);
    assert.equal(assistantOnly.stopped, false);

    const unclear = await handleStopCalling({
      callId: call.id,
      turns: [{ role: "user", text: "Can you call tomorrow?" }],
    });
    assert.equal(unclear.ask, null);
    const stillPending = await getCallById(call.id);
    assert.equal(stillPending?.stopCallingConfirmPending, 1);

    await appendTurns(call.id, [
      {
        at: new Date().toISOString(),
        role: "user",
        text: "Yes I do",
      },
    ]);
    const confirmed = await handleStopCalling({
      callId: call.id,
      turns: [
        {
          role: "assistant",
          text: "Just to check, would you like us to stop calling you?",
        },
        { role: "user", text: "Yes I do" },
      ],
    });
    assert.equal(confirmed.ask, null);
    assert.equal(confirmed.stopped, true);
    const done = await getCallById(call.id);
    assert.equal(done?.stopCallingConfirmPending, 0);
    assert.equal(done ? callAllowsDoNotCall(done) : false, true);

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("does not lose a clear stop that arrives in the same batch", async () => {
    const call = await makeCall();
    await handleStopCalling({
      callId: call.id,
      turns: [{ role: "user", text: "Please remove me." }],
    });
    await appendTurns(call.id, [
      {
        at: new Date().toISOString(),
        role: "user",
        text: "Stop calling me now",
      },
    ]);
    const result = await handleStopCalling({
      callId: call.id,
      turns: [
        { role: "user", text: "Can you call tomorrow?" },
        { role: "user", text: "Stop calling me now" },
      ],
    });
    assert.equal(result.ask, null);
    assert.equal(result.stopped, true);
    const done = await getCallById(call.id);
    assert.equal(done?.stopCallingConfirmPending, 0);
    assert.equal(done ? callAllowsDoNotCall(done) : false, true);
    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });
});
