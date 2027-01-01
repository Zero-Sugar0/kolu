import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CHARGE_RETRY_CRON } from "./charge-retry-schedule";

describe("charge retry schedule", () => {
  it("runs at minute 0 so it shares the hourly Neon wake", () => {
    assert.equal(CHARGE_RETRY_CRON, "0 * * * *");
  });
});
