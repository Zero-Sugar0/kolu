import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createMemoryChargeStore,
  rememberReachCharge,
  settleRememberedRun,
} from "./charge-ledger";
import { settlementCostFromRun } from "./result";

const USER = "user-1";
const RUN = "01JGXYZABCDEFGHJKMNPQRSTVW";

describe("settlementCostFromRun", () => {
  it("waits while the run is still going", () => {
    assert.equal(
      settlementCostFromRun({
        cost: { value: 0.04 },
        runId: RUN,
        status: "RUNNING",
      }),
      null
    );
  });

  it("uses the real cost once the run is terminal", () => {
    assert.equal(
      settlementCostFromRun({
        cost: { value: 0.04 },
        runId: RUN,
        status: "COMPLETED",
      }),
      0.04
    );
    assert.equal(settlementCostFromRun({ runId: RUN, status: "FAILED" }), 0);
  });
});

describe("reach charge ledger", () => {
  it("settles a pending run once and ignores a later replay", async () => {
    const store = createMemoryChargeStore();
    await rememberReachCharge(store, {
      hold: {
        askedProviderUsd: 0.25,
        overage: false,
        reservationId: "res-1",
        userId: USER,
      },
      idempotencyKey: "reach-replay-1",
      runId: RUN,
      settled: false,
      settledCustomerUsd: null,
      userId: USER,
    });

    const first = await settleRememberedRun(store, {
      customerUsd: 0.08,
      runId: RUN,
      userId: USER,
    });
    assert.equal(first.alreadySettled, false);
    assert.equal(first.record?.settledCustomerUsd, 0.08);

    const replay = await settleRememberedRun(store, {
      customerUsd: 0.08,
      runId: RUN,
      userId: USER,
    });
    assert.equal(replay.alreadySettled, true);
    assert.equal(replay.record?.settledCustomerUsd, 0.08);

    const byKey = await store.getByKey(USER, "reach-replay-1");
    assert.equal(byKey?.runId, RUN);
    assert.equal(byKey?.settled, true);
  });

  it("does not insert a second charge for the same run or key", async () => {
    const store = createMemoryChargeStore();
    const first = await rememberReachCharge(store, {
      hold: null,
      idempotencyKey: "reach-replay-2",
      runId: RUN,
      settled: true,
      settledCustomerUsd: 0.1,
      userId: USER,
    });
    const again = await rememberReachCharge(store, {
      hold: null,
      idempotencyKey: "reach-replay-2",
      runId: RUN,
      settled: true,
      settledCustomerUsd: 0.2,
      userId: USER,
    });
    assert.equal(again.settledCustomerUsd, first.settledCustomerUsd);
  });
});
