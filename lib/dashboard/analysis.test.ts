import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ATTENTION_LIMIT,
  heatmapCounts,
  percentChange,
  previousNow,
  rankAttention,
  WEEKDAYS,
} from "@/lib/dashboard/analysis";

describe("heatmapCounts", () => {
  it("is a 7 by 24 grid, Monday first", () => {
    const grid = heatmapCounts([]);
    assert.equal(grid.length, 7);
    assert.ok(grid.every((row) => row.length === 24));
    assert.equal(WEEKDAYS[0], "Mon");
  });

  it("puts an event on its weekday and hour", () => {
    // 2026-12-07 is a Monday, 2026-12-13 a Sunday.
    const grid = heatmapCounts([
      new Date("2026-12-07T09:15:00Z"),
      new Date("2026-12-07T09:45:00Z"),
      new Date("2026-12-13T23:00:00Z"),
    ]);
    assert.equal(grid[0][9], 2);
    assert.equal(grid[6][23], 1);
    assert.equal(
      grid.flat().reduce((sum, value) => sum + value, 0),
      3
    );
  });
});

describe("previousNow", () => {
  it("steps back by the length of the period", () => {
    const now = new Date("2026-12-11T12:00:00Z");
    assert.equal(
      previousNow("week", now).toISOString().slice(0, 10),
      "2026-12-04"
    );
    assert.equal(
      previousNow("month", now).toISOString().slice(0, 10),
      "2026-11-11"
    );
    assert.equal(
      previousNow("today", now).toISOString().slice(0, 10),
      "2026-12-10"
    );
  });
});

describe("percentChange", () => {
  it("gives a whole-number percentage change", () => {
    assert.equal(percentChange(12, 10), 20);
    assert.equal(percentChange(5, 10), -50);
  });

  it("is null when there was nothing before, so the card can say new", () => {
    assert.equal(percentChange(4, 0), null);
    assert.equal(percentChange(0, 0), null);
  });
});

describe("rankAttention", () => {
  it("puts the most urgent first, keeping order within a tone", () => {
    const ranked = rankAttention([
      { detail: "a", label: "Approval", tone: "warning" },
      { detail: "b", label: "Overdue", tone: "danger" },
      { detail: "c", label: "Another approval", tone: "warning" },
      { detail: "d", label: "Plan", tone: "success" },
    ]);
    assert.deepEqual(
      ranked.map((item) => item.label),
      ["Overdue", "Approval", "Another approval", "Plan"]
    );
  });

  it("is capped so the list stays short", () => {
    const many = Array.from({ length: ATTENTION_LIMIT + 4 }, (_, i) => ({
      detail: "",
      label: `Item ${i}`,
      tone: "warning" as const,
    }));
    assert.equal(rankAttention(many).length, ATTENTION_LIMIT);
  });
});

describe("previousNow in the owner's zone", () => {
  it("keeps the same local time a period earlier", () => {
    // 10:30 in New York on Friday 18 December, and a week before it.
    const now = new Date("2026-12-18T15:30:00Z");
    assert.equal(
      previousNow("week", now, "America/New_York").toISOString(),
      "2026-12-11T15:30:00.000Z"
    );
  });

  it("keeps the local hour across the end of daylight saving", () => {
    // 10:30 in New York on 3 November, after the clocks went back. A week before, the clocks were
    // still on daylight time, so the same local time is 14:30 UTC.
    const now = new Date("2026-11-03T15:30:00Z");
    assert.equal(
      previousNow("week", now, "America/New_York").toISOString(),
      "2026-10-27T14:30:00.000Z"
    );
  });

  it("keeps 10:30 when the earlier day is the spring-forward day", () => {
    // 10:30 EDT on 15 March. A week earlier is 8 March, the day the clocks went forward at 2am, so
    // the same local time is 14:30 UTC, not one hour out.
    const now = new Date("2026-03-15T14:30:00Z");
    assert.equal(
      previousNow("week", now, "America/New_York").toISOString(),
      "2026-03-08T14:30:00.000Z"
    );
  });

  it("keeps 10:30 when the earlier day is the fall-back day", () => {
    // 10:30 EST on 8 November. A week earlier is 1 November, the day the clocks went back, so the
    // same local time is 15:30 UTC.
    const now = new Date("2026-11-08T15:30:00Z");
    assert.equal(
      previousNow("week", now, "America/New_York").toISOString(),
      "2026-11-01T15:30:00.000Z"
    );
  });
});
