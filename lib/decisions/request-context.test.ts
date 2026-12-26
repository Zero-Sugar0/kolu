import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { latestUserRequestFromMessages } from "@/lib/decisions/request-context";

describe("approval request context", () => {
  it("reads the latest user text", () => {
    const text = latestUserRequestFromMessages([
      { parts: [{ text: "old", type: "text" }], role: "user" },
      { parts: [{ text: "reply", type: "text" }], role: "assistant" },
      { parts: [{ text: "send the invoice", type: "text" }], role: "user" },
    ]);
    assert.equal(text, "send the invoice");
  });
});
