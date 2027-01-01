import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimateTokens, formatStateOfYed } from "@/lib/ai/state-of-yed-format";

describe("formatStateOfYed", () => {
  it("includes the approval mode meaning and omits missing parts", () => {
    const text = formatStateOfYed({
      approvalMode: "always_ask",
      connectedApps: ["Gmail", "Google Calendar"],
      creditsLeftPercent: 80,
      openMissions: 1,
      openPlans: 2,
      openTasks: 4,
    });
    assert.match(text, /Approval mode: always_ask/);
    assert.match(text, /Research, reading and notifying the owner run freely/);
    assert.match(text, /Connected apps: Gmail, Google Calendar/);
    assert.match(text, /Open work: 4 tasks, 2 plans, 1 mission/);
    assert.match(text, /Credits left: 80%/);
    assert.ok(estimateTokens(text) < 150);
  });

  it("stays under 150 tokens for a full example user", () => {
    const text = formatStateOfYed({
      approvalMode: "approve_for_me",
      connectedApps: [
        "Gmail",
        "Google Calendar",
        "Slack",
        "QuickBooks",
        "HubSpot",
      ],
      creditsLeftPercent: 80,
      openMissions: 2,
      openPlans: 3,
      openTasks: 11,
    });
    assert.ok(estimateTokens(text) < 150, text);
  });

  it("returns empty when every part failed", () => {
    assert.equal(formatStateOfYed({}), "");
  });
});
