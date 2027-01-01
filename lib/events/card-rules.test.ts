import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appLabelFromTrigger,
  eventPollMs,
  isFinishedEventStatus,
  toolkitCandidates,
  triggerDisplayLabel,
} from "@/lib/events/card-rules";

describe("appLabelFromTrigger", () => {
  it("shows only the app name", () => {
    assert.equal(appLabelFromTrigger("GMAIL_NEW_GMAIL_MESSAGE"), "Gmail");
    assert.equal(appLabelFromTrigger("slack_message"), "Slack");
  });
});

describe("triggerDisplayLabel", () => {
  it("pairs the app name with a readable action", () => {
    assert.equal(
      triggerDisplayLabel("GMAIL_NEW_GMAIL_MESSAGE"),
      "Gmail · New message"
    );
  });
});

describe("toolkitCandidates", () => {
  it("tries the longest toolkit name first, without underscores", () => {
    assert.deepEqual(toolkitCandidates("GOOGLE_SHEETS_NEW_ROW"), [
      "google_sheets",
      "googlesheets",
      "google",
    ]);
    assert.deepEqual(toolkitCandidates("GMAIL_NEW_GMAIL_MESSAGE"), [
      "gmail_new",
      "gmailnew",
      "gmail",
    ]);
    assert.deepEqual(toolkitCandidates("GRANOLA_MCP_NEW_NOTE"), [
      "granola_mcp",
      "granolamcp",
      "granola",
    ]);
  });
});

describe("event status", () => {
  it("finishes on processed and failed, and keeps following halted events", () => {
    assert.equal(isFinishedEventStatus("processed"), true);
    assert.equal(isFinishedEventStatus("failed"), true);
    assert.equal(isFinishedEventStatus("halted"), false);
    assert.equal(eventPollMs("processed"), 0);
    assert.equal(eventPollMs("halted"), 15_000);
  });
});
