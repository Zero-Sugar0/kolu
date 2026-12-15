import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CHAT_SUGGESTIONS } from "@/lib/chat/suggestions";

describe("chat suggestions", () => {
  it("keeps each label short, so it fits on one line", () => {
    for (const item of CHAT_SUGGESTIONS) {
      assert.ok(
        item.label.length <= 40,
        `${item.id} label is ${item.label.length} characters`
      );
    }
  });

  it("has unique ids, and at least one recipe-formula suggestion", () => {
    const ids = CHAT_SUGGESTIONS.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(
      CHAT_SUGGESTIONS.some((item) => item.prompt.startsWith("TASK: "))
    );
  });

  it("gives every suggestion a prompt and the apps it uses", () => {
    for (const item of CHAT_SUGGESTIONS) {
      assert.ok(item.prompt.length > 20, item.id);
      assert.ok(item.apps.length >= 1, item.id);
    }
  });
});
