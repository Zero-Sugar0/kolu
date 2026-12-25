import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  callbackBrief,
  E164_PATTERN,
  MAX_NO_ANSWER_TRIES,
  nextStep,
  parseCallbackPayload,
} from "./callback-rules";

const good = {
  agentId: "agent-1",
  attempt: 0,
  brief: callbackBrief("Call back about the quote", 1),
  numberId: "number-1",
  to: "+14155550100",
};

describe("nextStep", () => {
  it("places the call when nothing blocks it", () => {
    assert.equal(nextStep(null), "place");
  });
  it("stops for good on do-not-call and missing setup", () => {
    assert.equal(nextStep({ code: "dnc" }), "stop");
    assert.equal(nextStep({ code: "setup" }), "stop");
  });
  it("waits on caps and calling hours", () => {
    assert.equal(nextStep({ code: "caps" }), "wait");
    assert.equal(nextStep({ code: "hours" }), "wait");
  });
});

describe("parseCallbackPayload", () => {
  it("accepts a well-formed payload", () => {
    const parsed = parseCallbackPayload(JSON.stringify(good));
    assert.ok(parsed);
    assert.equal(parsed.to, "+14155550100");
    assert.equal(parsed.brief.callbackTries, 1);
  });
  it("rejects bad JSON", () => {
    assert.equal(parseCallbackPayload("{not json"), null);
  });
  it("rejects a number that is not in full international form", () => {
    const bad = { ...good, to: "4155550100" };
    assert.equal(parseCallbackPayload(JSON.stringify(bad)), null);
  });
  it("rejects more tries than the limit", () => {
    const bad = {
      ...good,
      brief: callbackBrief("x", MAX_NO_ANSWER_TRIES + 1),
    };
    assert.equal(parseCallbackPayload(JSON.stringify(bad)), null);
  });
});

describe("E164_PATTERN", () => {
  it("matches full international numbers only", () => {
    assert.ok(E164_PATTERN.test("+14155550100"));
    assert.ok(!E164_PATTERN.test("14155550100"));
    assert.ok(!E164_PATTERN.test("+0123"));
  });
});

describe("callbackBrief", () => {
  it("trims a long purpose to the limit", () => {
    assert.equal(callbackBrief("a".repeat(500)).purpose.length, 300);
  });
});
