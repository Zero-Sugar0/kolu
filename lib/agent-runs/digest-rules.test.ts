import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDueForCheckIn, isDueForDigest } from "@/lib/agent-runs/daily-rules";
import { formatDigest } from "@/lib/agent-runs/digest-rules";

// 06:30 UTC is 08:30 in Accra (UTC+0).
const eightThirty = new Date("2026-12-06T08:30:00Z");
const hoursBefore = (hours: number) =>
  new Date(eightThirty.getTime() - hours * 3_600_000);

describe("formatDigest", () => {
  it("returns null when nothing needs reporting", () => {
    assert.equal(
      formatDigest({ dueSoon: [], overdue: [], waitingApproval: 0 }),
      null
    );
  });

  it("lists overdue, due-soon and approval counts", () => {
    const text = formatDigest({
      dueSoon: ["Call supplier"],
      overdue: ["Send invoice"],
      waitingApproval: 2,
    });
    assert.equal(
      text,
      "Your digest: 1 overdue: Send invoice. 1 due in the next day: Call supplier. 2 waiting for your approval (money, deletions or public posts)."
    );
  });

  it("caps the titles it names", () => {
    const text = formatDigest({
      dueSoon: [],
      overdue: ["a", "b", "c", "d"],
      waitingApproval: 0,
    });
    assert.match(text ?? "", /4 overdue: a; b; c…/);
  });
});

describe("isDueForCheckIn", () => {
  it("never runs when off", () => {
    assert.equal(
      isDueForCheckIn({
        checkInFrequency: "off",
        lastCheckInAt: null,
        now: eightThirty,
        timeZone: "UTC",
      }),
      false
    );
  });

  it("waits for the interval for every-4-hours", () => {
    const base = {
      checkInFrequency: "every-4-hours",
      now: eightThirty,
      timeZone: "UTC",
    };
    assert.equal(
      isDueForCheckIn({ ...base, lastCheckInAt: hoursBefore(3) }),
      false
    );
    assert.equal(
      isDueForCheckIn({ ...base, lastCheckInAt: hoursBefore(4) }),
      true
    );
  });

  it("does not run outside the working window", () => {
    assert.equal(
      isDueForCheckIn({
        checkInFrequency: "every-4-hours",
        lastCheckInAt: null,
        now: new Date("2026-12-06T23:30:00Z"),
        timeZone: "UTC",
      }),
      false
    );
  });
});

describe("isDueForDigest", () => {
  it("sends a daily digest once after 08:00", () => {
    assert.equal(
      isDueForDigest({
        digestFrequency: "daily",
        lastDigestAt: null,
        now: eightThirty,
        timeZone: "UTC",
      }),
      true
    );
    assert.equal(
      isDueForDigest({
        digestFrequency: "daily",
        lastDigestAt: hoursBefore(5),
        now: eightThirty,
        timeZone: "UTC",
      }),
      false
    );
  });

  it("never sends when off", () => {
    assert.equal(
      isDueForDigest({
        digestFrequency: "off",
        lastDigestAt: null,
        now: eightThirty,
        timeZone: "UTC",
      }),
      false
    );
  });
});
