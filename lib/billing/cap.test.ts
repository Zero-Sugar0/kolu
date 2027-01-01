import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { inArray, sql } from "drizzle-orm";
import { overageCapReached, setOverageSpendCapCents } from "@/lib/billing/cap";
import { callOverageCapBlock } from "@/lib/billing/overage-gate";
import { db } from "@/lib/db/queries";
import { usageEvent, user } from "@/lib/db/schema";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  await db.$client.end({ timeout: 5 });
});

describe("overage spend cap", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    if (userIds.length === 0) {
      return;
    }
    await db.delete(usageEvent).where(inArray(usageEvent.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  });

  it("blocks further call overage once the cap is reached", async () => {
    const rows = (await db.execute(sql`
      INSERT INTO "User" (email, "subscriptionPlan", "subscriptionStatus")
      VALUES (${`cap-${Date.now()}@example.test`}, 'starter', 'active')
      RETURNING id
    `)) as unknown as { id: string }[];
    const userId = rows[0].id;
    userIds.push(userId);
    await db.insert(usageEvent).values([
      {
        costUsd: 0,
        kind: "voice_minute",
        quantity: 400,
        userId,
      },
      {
        costUsd: 1.4,
        kind: "call_overage",
        quantity: 10,
        userId,
      },
    ]);
    await setOverageSpendCapCents(userId, 100);
    assert.equal(await overageCapReached(userId), true);
    assert.match((await callOverageCapBlock(userId)) ?? "", /spend cap/);
  });
});
