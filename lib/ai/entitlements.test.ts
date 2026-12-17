import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { maxMessagesPerHour } from "@/lib/ai/entitlements";

describe("maxMessagesPerHour", () => {
  it("caps guests at 5 an hour, whatever the plan", () => {
    assert.equal(maxMessagesPerHour("guest", null), 5);
  });

  it("gives a regular owner without a plan Starter's 50 an hour", () => {
    assert.equal(maxMessagesPerHour("regular", null), 50);
  });

  it("gives each paid plan its own hourly limit", () => {
    assert.equal(maxMessagesPerHour("regular", "starter"), 50);
    assert.equal(maxMessagesPerHour("regular", "growth"), 150);
    assert.equal(maxMessagesPerHour("regular", "business"), 400);
  });
});
