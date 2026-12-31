import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { and, eq, isNotNull } from "drizzle-orm";
import { retryUnreportedCharges } from "@/lib/billing/charge-retry";
import { db } from "@/lib/db/queries";
import { billingCharge } from "@/lib/db/schema";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  await db.$client.end({ timeout: 5 });
});

describe("charge retry sweep", { skip: !hasDatabase }, () => {
  it("returns immediately when no charge is waiting for Polar", async () => {
    const pending = await db
      .select({ id: billingCharge.id })
      .from(billingCharge)
      .where(
        and(
          eq(billingCharge.polarReported, false),
          eq(billingCharge.usageRecorded, true),
          isNotNull(billingCharge.payload)
        )
      )
      .limit(1);
    if (pending.length > 0) {
      return;
    }
    const result = await retryUnreportedCharges();
    assert.equal(result.retried, 0);
    assert.equal(result.failed, 0);
  });
});
