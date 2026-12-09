import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { durableChatMaxSteps, isDurableChatEnabled } from "./durable-flag";

const saved = {
  DURABLE_CHAT: process.env.DURABLE_CHAT,
  DURABLE_CHAT_MAX_STEPS: process.env.DURABLE_CHAT_MAX_STEPS,
};

function restore(name: "DURABLE_CHAT" | "DURABLE_CHAT_MAX_STEPS") {
  if (saved[name] === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = saved[name];
  }
}

describe("durable chat flag", () => {
  beforeEach(() => {
    delete process.env.DURABLE_CHAT;
    delete process.env.DURABLE_CHAT_MAX_STEPS;
  });

  afterEach(() => {
    restore("DURABLE_CHAT");
    restore("DURABLE_CHAT_MAX_STEPS");
  });

  it("is on only for the exact value 1", () => {
    process.env.DURABLE_CHAT = "1";
    assert.equal(isDurableChatEnabled(), true);
    for (const value of ["0", "", "true", "yes", " 1"]) {
      process.env.DURABLE_CHAT = value;
      assert.equal(
        isDurableChatEnabled(),
        false,
        `value ${JSON.stringify(value)}`
      );
    }
  });

  it("is off when the variable is removed", () => {
    assert.equal(isDurableChatEnabled(), false);
  });

  it("defaults the step budget to 40 and accepts only positive integers", () => {
    assert.equal(durableChatMaxSteps(), 40);
    process.env.DURABLE_CHAT_MAX_STEPS = "12";
    assert.equal(durableChatMaxSteps(), 12);
    for (const value of ["0", "-3", "2.5", "many"]) {
      process.env.DURABLE_CHAT_MAX_STEPS = value;
      assert.equal(durableChatMaxSteps(), 40, `value ${value}`);
    }
  });
});
