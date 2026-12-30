import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { agentTimer, user } from "@/lib/db/schema";
import { scheduleTimer, setTimerPublishForTests } from "@/lib/timers/service";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  setTimerPublishForTests(null);
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

async function makeUser() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email)
    VALUES (${`timer-${Date.now()}-${Math.random()}@example.test`})
    RETURNING id
  `)) as unknown as { id: string }[];
  return rows[0].id;
}

describe("scheduleTimer dedupe", { skip: !hasDatabase }, () => {
  it("does not create two reminders for identical timerSet calls without an idempotencyKey", async () => {
    setTimerPublishForTests(async () => ({ messageId: "msg-test" }));
    const userId = await makeUser();
    const request = {
      chatId: undefined,
      delaySeconds: 120,
      kind: "reminder" as const,
      label: "Call the client",
      payload: "Remind me to call the client",
      userId,
    };

    const first = await scheduleTimer(request);
    const second = await scheduleTimer(request);

    assert.equal(first.created, true);
    assert.equal(second.created, false);
    assert.equal(second.timer.id, first.timer.id);

    const rows = await db
      .select()
      .from(agentTimer)
      .where(eq(agentTimer.userId, userId));
    assert.equal(rows.length, 1);

    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });
});
