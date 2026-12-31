import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { forgePollMessageId } from "@/lib/forge/poll-message";

describe("forgePollMessageId", () => {
  it("returns the same id for one call so a retry cannot post twice", () => {
    assert.equal(forgePollMessageId("call_1"), forgePollMessageId("call_1"));
    assert.notEqual(forgePollMessageId("call_1"), forgePollMessageId("call_2"));
  });
});
