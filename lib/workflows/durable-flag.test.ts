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

  it("is on by default and only the exact value 0 turns it off", () => {
    assert.equal(isDurableChatEnabled(), true);
    process.env.DURABLE_CHAT = "1";
    assert.equal(isDurableChatEnabled(), true);
    process.env.DURABLE_CHAT = "0";
    assert.equal(isDurableChatEnabled(), false);
    for (const value of ["", "true", "yes", " 0"]) {
      process.env.DURABLE_CHAT = value;
      assert.equal(
        isDurableChatEnabled(),
        true,
        `value ${JSON.stringify(value)}`
      );
    }
  });

  it("defaults the step budget to 48 and accepts only positive integers", () => {
    assert.equal(durableChatMaxSteps(), 48);
    process.env.DURABLE_CHAT_MAX_STEPS = "12";
    assert.equal(durableChatMaxSteps(), 12);
    for (const value of ["0", "-3", "2.5", "many"]) {
      process.env.DURABLE_CHAT_MAX_STEPS = value;
      assert.equal(durableChatMaxSteps(), 48, `value ${value}`);
    }
  });
});
