import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user, voiceCall } from "@/lib/db/schema";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { runCallTool } from "@/lib/voice/call-tools";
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

async function speak(
  callId: string,
  turns: { role: "assistant" | "user"; text: string }[]
) {
  await appendTurns(
    callId,
    turns.map((turn) => ({ ...turn, at: new Date().toISOString() }))
  );
  return await handleStopCalling({ callId, turns });
}

describe("stop-calling confirmation flow", { skip: !hasDatabase }, () => {
  it("does not treat an unrelated yes as confirmation", async () => {
    const call = await makeCall();
    const asked = await speak(call.id, [
      { role: "user", text: "Please remove me." },
    ]);
    assert.equal(
      asked.ask,
      "Just to check, would you like us to stop calling you?"
    );
    const pending = await getCallById(call.id);
    assert.equal(pending?.stopCallingState, "asked");
    assert.equal(pending ? await callAllowsDoNotCall(pending) : true, false);

    const unrelated = await speak(call.id, [
      { role: "user", text: "Yes, 3pm works" },
    ]);
    assert.equal(unrelated.stopped, false);
    const again = await speak(call.id, [
      { role: "user", text: "Please remove me" },
    ]);
    assert.equal(
      again.ask,
      "Just to check, would you like us to stop calling you?"
    );
    const askedAgain = await getCallById(call.id);
    assert.equal(askedAgain?.stopCallingState, "asked");
    assert.equal(
      askedAgain ? await callAllowsDoNotCall(askedAgain) : true,
      false
    );

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("does not mark a later brochure yes after the caller declined", async () => {
    const call = await makeCall();
    await speak(call.id, [{ role: "user", text: "Please remove me." }]);
    await speak(call.id, [{ role: "user", text: "No" }]);
    const declined = await getCallById(call.id);
    assert.equal(declined?.stopCallingState, "declined");
    const later = await speak(call.id, [
      { role: "user", text: "yes, send the brochure" },
    ]);
    assert.equal(later.stopped, false);
    const done = await getCallById(call.id);
    assert.equal(done ? await callAllowsDoNotCall(done) : true, false);

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("walks every caller turn so a later clear stop is not lost", async () => {
    const call = await makeCall();
    await speak(call.id, [{ role: "user", text: "Please remove me." }]);
    const result = await speak(call.id, [
      { role: "user", text: "No" },
      { role: "user", text: "Stop calling me now" },
    ]);
    assert.equal(result.stopped, false);
    assert.equal(
      result.ask,
      "Just to check, would you like us to stop calling you?"
    );
    const asked = await getCallById(call.id);
    assert.equal(asked?.stopCallingState, "asked");
    assert.equal(asked ? await callAllowsDoNotCall(asked) : true, false);

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("asks for confirmation when the tool sees a none phrase", async () => {
    const call = await makeCall();
    await appendTurns(call.id, [
      {
        at: new Date().toISOString(),
        role: "user",
        text: "Thanks, goodbye.",
      },
    ]);
    const current = await getCallById(call.id);
    if (!current) {
      throw new Error("Could not reload the test call.");
    }
    const result = JSON.parse(
      await runCallTool(current, "mark_do_not_call", "{}")
    ) as { ask?: string; saved?: boolean };
    assert.equal(
      result.ask,
      "Just to check, would you like us to stop calling you?"
    );
    assert.equal(result.saved, false);
    const asked = await getCallById(call.id);
    assert.equal(asked?.stopCallingState, "asked");

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("lets the tool guard mark only a confirmed call", async () => {
    const call = await makeCall();
    await speak(call.id, [{ role: "user", text: "Please remove me." }]);
    const pending = await getCallById(call.id);
    assert.equal(pending ? await callAllowsDoNotCall(pending) : true, false);
    const sameBatch = await speak(call.id, [
      { role: "user", text: "Please remove me." },
      { role: "user", text: "yes" },
    ]);
    assert.equal(sameBatch.stopped, false);
    const stillAsked = await getCallById(call.id);
    assert.equal(stillAsked?.stopCallingState, "asked");

    await speak(call.id, [
      {
        role: "assistant",
        text: "Just to check, would you like us to stop calling you?",
      },
      { role: "user", text: "sure" },
    ]);
    const confirmed = await getCallById(call.id);
    assert.equal(confirmed?.stopCallingState, "confirmed");
    assert.equal(
      confirmed ? await callAllowsDoNotCall(confirmed) : false,
      true
    );

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("keeps a confirmed stop when a later turn in the same batch is unclear", async () => {
    const call = await makeCall();
    const result = await speak(call.id, [
      { role: "user", text: "Stop calling me." },
      { role: "user", text: "Can you call me tomorrow?" },
    ]);
    assert.equal(result.stopped, true);
    const done = await getCallById(call.id);
    assert.equal(done?.stopCallingState, "confirmed");

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });

  it("keeps a stored Jev rejection when a later Jev call fails", async () => {
    const saved = snapshotEnv();
    enableDecisions();
    mockDecisionTransport(() => ({
      answers: [{ name: "stop_calling", probability: 0.05, type: "predicate" }],
    }));
    const call = await makeCall();
    const rejected = await speak(call.id, [
      { role: "user", text: "Stop calling me now" },
    ]);
    assert.equal(rejected.stopped, false);
    const stored = await getCallById(call.id);
    assert.equal(stored?.stopCallingJevRejected, true);
    mockDecisionFailure(new Error("Jev unavailable"));
    assert.equal(stored ? await callAllowsDoNotCall(stored) : true, false);
    resetDecisionTransport();
    restoreEnv(saved);

    await db.delete(voiceCall).where(eq(voiceCall.id, call.id));
    await db.delete(user).where(eq(user.id, call.userId));
  });
});
