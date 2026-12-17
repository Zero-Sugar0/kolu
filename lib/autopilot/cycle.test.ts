import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { nextStage } from "@/lib/autopilot/cycle";
import type { AutopilotStatus } from "@/lib/autopilot/status";

const base: AutopilotStatus = {
  budgetCents: 500,
  counts: {
    contacted: 0,
    doNotContact: 0,
    found: 0,
    notInterested: 0,
    qualified: 0,
    replied: 0,
    waiting: 0,
    won: 0,
  },
  goal: "Find 15 leads",
  id: "a1",
  kind: "leads",
  lastReport: null,
  name: "Leads",
  nextChecks: [],
  progress: 0,
  remaining: 15,
  replies: 0,
  sent: 0,
  spentCents: 0,
  status: "active",
  target: 15,
  topLeads: [],
};
const now = new Date("2026-12-21T10:00:00Z");
const none = { contactable: 0, unenriched: 0, unscored: 0 };

describe("nextStage", () => {
  it("discovers leads when there are none", () => {
    assert.equal(nextStage(base, none, now).stage, "discover");
  });

  it("enriches, then scores, then contacts, in that order", () => {
    assert.equal(
      nextStage(
        base,
        { ...none, contactable: 1, unenriched: 2, unscored: 1 },
        now
      ).stage,
      "enrich"
    );
    assert.equal(
      nextStage(base, { ...none, contactable: 1, unscored: 1 }, now).stage,
      "score"
    );
    assert.equal(
      nextStage(base, { ...none, contactable: 1 }, now).stage,
      "outreach"
    );
  });

  it("checks replies as soon as a check is due, before anything else", () => {
    const due = {
      ...base,
      nextChecks: [{ at: "2026-12-20T10:00:00.000Z", leadName: "Sam" }],
    };
    assert.equal(
      nextStage(due, { ...none, contactable: 3 }, now).stage,
      "check_replies"
    );
  });

  it("proposes a change when the list is used up and few have answered", () => {
    const sent = { ...base, replies: 0, sent: 12 };
    assert.equal(nextStage(sent, none, now).stage, "adapt");
  });

  it("does nothing once the target is reached, or while the autopilot is paused", () => {
    assert.equal(nextStage({ ...base, remaining: 0 }, none, now).stage, null);
    assert.equal(
      nextStage({ ...base, status: "paused" }, none, now).stage,
      null
    );
  });
});
