import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type BriefEvent,
  eventsNeedingBrief,
  formatBrief,
} from "@/lib/missions/brief";
import {
  isProposalExpired,
  type PatternOccurrence,
  PROPOSAL_EXPIRY_DAYS,
  patternsToPropose,
} from "@/lib/missions/proposals";

const NOW = new Date("2027-01-10T09:00:00Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const DAY = 24 * 60 * 60 * 1000;

const meeting = (overrides: Partial<BriefEvent>): BriefEvent => ({
  attendees: [{ email: "buyer@acme.com", name: "Ama Mensah" }],
  cancelled: false,
  id: "e1",
  startsAt: at(32),
  title: "Acme pricing call",
  ...overrides,
});

describe("the pre-meeting brief", () => {
  it("picks a meeting that starts in the brief window and has someone else attending", () => {
    const due = eventsNeedingBrief([meeting({})], {
      alreadyBriefed: new Set(),
      now: NOW,
      ownerEmail: "owner@yed.app",
    });
    assert.equal(due.length, 1);
  });

  it("skips meetings outside the window, cancelled ones, owner-only ones, and ones already briefed", () => {
    const events = [
      meeting({ id: "late", startsAt: at(60) }),
      meeting({ cancelled: true, id: "cancelled" }),
      meeting({ attendees: [{ email: "owner@yed.app" }], id: "solo" }),
      meeting({ id: "briefed" }),
    ];
    const due = eventsNeedingBrief(events, {
      alreadyBriefed: new Set(["briefed"]),
      now: NOW,
      ownerEmail: "owner@yed.app",
    });
    assert.deepEqual(due, []);
  });

  it("names who is attending, by name when known", () => {
    const text = formatBrief(meeting({}), "owner@yed.app");
    assert.match(text, /"Acme pricing call"/);
    assert.match(text, /with Ama Mensah/);
  });
});

describe("mission proposals", () => {
  const occurrences = (count: number, daysAgo: number): PatternOccurrence[] =>
    Array.from({ length: count }, () => ({
      at: new Date(NOW.getTime() - daysAgo * DAY),
      key: "chase-overdue-invoice",
    }));

  it("proposes a mission for a pattern that repeated enough recently", () => {
    const keys = patternsToPropose(occurrences(3, 2), {
      now: NOW,
      openKeys: new Set(),
    });
    assert.deepEqual(keys, ["chase-overdue-invoice"]);
  });

  it("does not propose a pattern that is too rare, too old, or already proposed", () => {
    assert.deepEqual(
      patternsToPropose(occurrences(2, 2), { now: NOW, openKeys: new Set() }),
      []
    );
    assert.deepEqual(
      patternsToPropose(occurrences(5, 30), { now: NOW, openKeys: new Set() }),
      []
    );
    assert.deepEqual(
      patternsToPropose(occurrences(3, 2), {
        now: NOW,
        openKeys: new Set(["chase-overdue-invoice"]),
      }),
      []
    );
  });

  it("expires an unanswered proposal after the expiry window", () => {
    const created = new Date(NOW.getTime() - PROPOSAL_EXPIRY_DAYS * DAY);
    assert.equal(isProposalExpired(created, NOW), true);
    assert.equal(isProposalExpired(new Date(NOW.getTime() - DAY), NOW), false);
  });
});
