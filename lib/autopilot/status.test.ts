import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeAutopilot } from "@/lib/autopilot/status";

const autopilot = {
  budgetCents: 500,
  goal: "Find 15 leads",
  id: "a1",
  kind: "leads",
  lastReport: null,
  name: "Leads",
  spentCents: 0,
  status: "active",
  target: 15,
};
const now = new Date("2026-12-21T10:00:00Z");

describe("summarizeAutopilot", () => {
  it("counts the leads by status and works out the progress", () => {
    const leads = [
      {
        company: "Acme",
        id: "l1",
        name: "Sam",
        score: 80,
        status: "won",
        title: "Head of Growth",
      },
      {
        company: "Beta",
        id: "l2",
        name: "Ada",
        score: 90,
        status: "replied",
        title: "CMO",
      },
      {
        company: "Gamma",
        id: "l3",
        name: "Lee",
        score: 40,
        status: "new",
        title: null,
      },
    ];
    const status = summarizeAutopilot({ autopilot, leads, now, touches: [] });
    assert.equal(status.counts.found, 3);
    assert.equal(status.counts.won, 1);
    assert.equal(status.progress, Math.round((1 / 15) * 100));
    assert.equal(status.remaining, 14);
    assert.equal(status.topLeads[0].name, "Ada");
  });

  it("finds the messages still waiting for a reply, and when each lead is due a check", () => {
    const leads = [
      {
        company: "Acme",
        id: "l1",
        name: "Sam",
        score: 70,
        status: "contacted",
        title: null,
      },
    ];
    const touches = [
      { leadId: "l1", replyAt: null, sentAt: new Date("2026-12-20T10:00:00Z") },
    ];
    const status = summarizeAutopilot({ autopilot, leads, now, touches });
    assert.equal(status.counts.waiting, 1);
    assert.equal(status.sent, 1);
    assert.equal(status.nextChecks[0].leadName, "Sam");
    assert.equal(status.nextChecks[0].at, "2026-12-21T10:00:00.000Z");
  });

  it("does not wait on a lead who replied", () => {
    const leads = [
      {
        company: "Acme",
        id: "l1",
        name: "Sam",
        score: 70,
        status: "replied",
        title: null,
      },
    ];
    const touches = [
      {
        leadId: "l1",
        replyAt: new Date("2026-12-20T12:00:00Z"),
        sentAt: new Date("2026-12-20T10:00:00Z"),
      },
    ];
    const status = summarizeAutopilot({ autopilot, leads, now, touches });
    assert.equal(status.counts.waiting, 0);
    assert.equal(status.replies, 1);
    assert.equal(status.nextChecks.length, 0);
  });
});
