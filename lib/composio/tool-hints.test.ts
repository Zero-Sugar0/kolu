import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isReadOnlyAppTool } from "@/lib/ai/subagents/apps";
import { classifyToolName } from "@/lib/missions/rules";
import {
  clearToolHintsForTests,
  hintsFromMetadata,
  hintsSayReadOnly,
  rememberToolHints,
} from "./tool-hints";

describe("Composio tool hints", () => {
  it("treats readOnlyHint as read-only and destructiveHint as not", () => {
    assert.equal(
      hintsSayReadOnly(hintsFromMetadata({ tags: ["readOnlyHint"] })),
      true
    );
    assert.equal(
      hintsSayReadOnly(
        hintsFromMetadata({ tags: ["readOnlyHint", "destructiveHint"] })
      ),
      false
    );
  });

  it("treats GET as read-only when no destructive hint is present", () => {
    assert.equal(
      hintsSayReadOnly(hintsFromMetadata({ httpMethod: "GET" })),
      true
    );
    assert.equal(
      hintsSayReadOnly(hintsFromMetadata({ httpMethod: "POST" })),
      false
    );
  });

  it("refuses a misleading read name once metadata says it writes", () => {
    clearToolHintsForTests();
    rememberToolHints(
      "GMAIL_GET_AND_PURGE",
      hintsFromMetadata({ tags: ["destructiveHint"] })
    );
    assert.equal(isReadOnlyAppTool("GMAIL_GET_AND_PURGE"), false);
    assert.equal(classifyToolName("GMAIL_GET_AND_PURGE"), "delete");
  });

  it("keeps a known read working when metadata is missing", () => {
    clearToolHintsForTests();
    assert.equal(isReadOnlyAppTool("GMAIL_FETCH_EMAILS"), true);
    assert.equal(isReadOnlyAppTool("GMAIL_SEND_EMAIL"), false);
  });

  it("keeps a clear read when metadata omits readOnlyHint", () => {
    clearToolHintsForTests();
    rememberToolHints("GMAIL_FETCH_EMAILS", hintsFromMetadata({ tags: [] }));
    assert.equal(isReadOnlyAppTool("GMAIL_FETCH_EMAILS"), true);
    rememberToolHints(
      "GMAIL_FETCH_EMAILS",
      hintsFromMetadata({ httpMethod: "POST", tags: [] })
    );
    assert.equal(isReadOnlyAppTool("GMAIL_FETCH_EMAILS"), false);
  });
});
