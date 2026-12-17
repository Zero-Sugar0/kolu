import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  contactDecision,
  goalProgress,
  leadKey,
  nextCheckAt,
  scoreLead,
} from "@/lib/autopilot/rules";

describe("leadKey", () => {
  it("uses the email first, ignoring case", () => {
    assert.equal(
      leadKey({ email: "Sam@Acme.com", name: "Sam" }),
      "email:sam@acme.com"
    );
  });

  it("uses the domain and name when there is no email, ignoring www and punctuation", () => {
    assert.equal(
      leadKey({ domain: "https://www.acme.com/", name: "Sam O'Neil" }),
      "domain:acme.com|sam o neil"
    );
  });

  it("falls back to the company and name", () => {
    assert.equal(
      leadKey({ company: "Acme, Ltd", name: "Sam" }),
      "company:acme ltd|sam"
    );
  });
});

describe("contactDecision", () => {
  const now = new Date("2026-12-20T10:00:00Z");
  const base = {
    channelAddress: "sam@acme.com",
    lastSentAt: null,
    now,
    status: "qualified" as const,
    touches: 0,
  };

  it("allows a qualified lead with an address and no recent message", () => {
    assert.equal(contactDecision(base).allowed, true);
  });

  it("never chases a lead who replied, opted out, bounced or is already a customer", () => {
    for (const status of [
      "replied",
      "do_not_contact",
      "not_interested",
      "bounced",
      "won",
    ] as const) {
      assert.equal(contactDecision({ ...base, status }).allowed, false, status);
    }
  });

  it("stops after the touch limit, and waits between messages", () => {
    assert.equal(contactDecision({ ...base, touches: 3 }).allowed, false);
    const recent = new Date("2026-12-19T10:00:00Z");
    assert.equal(
      contactDecision({ ...base, lastSentAt: recent }).allowed,
      false
    );
  });

  it("needs an address on the channel", () => {
    assert.equal(
      contactDecision({ ...base, channelAddress: null }).allowed,
      false
    );
  });
});

describe("nextCheckAt", () => {
  it("checks at one day, three days and a week, then stops", () => {
    const sent = new Date("2026-12-20T10:00:00Z");
    assert.equal(
      nextCheckAt(sent, 0)?.toISOString(),
      "2026-12-21T10:00:00.000Z"
    );
    assert.equal(
      nextCheckAt(sent, 1)?.toISOString(),
      "2026-12-23T10:00:00.000Z"
    );
    assert.equal(
      nextCheckAt(sent, 2)?.toISOString(),
      "2026-12-27T10:00:00.000Z"
    );
    assert.equal(nextCheckAt(sent, 3), null);
  });
});

describe("scoreLead", () => {
  it("scores the parts that match, and explains them", () => {
    const result = scoreLead(
      {
        industries: ["software"],
        seniorities: ["director"],
        sizeMax: 200,
        sizeMin: 20,
        titles: ["head of growth"],
      },
      {
        industry: "Software",
        recentSignal: true,
        seniority: "Director",
        size: 80,
        title: "Head of Growth",
      }
    );
    assert.equal(result.score, 30 + 15 + 20 + 15 + 10);
    assert.ok(result.reasons.includes("Recent buying signal"));
  });
});

describe("goalProgress", () => {
  it("counts what is left of the target", () => {
    assert.deepEqual(goalProgress(15, 12), { done: false, remaining: 3 });
    assert.deepEqual(goalProgress(15, 17), { done: true, remaining: 0 });
  });
});
