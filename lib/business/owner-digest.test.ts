import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOwnerDigest } from "@/lib/business/owner-digest";

const now = new Date("2027-01-05T08:00:00Z");
const hours = (h: number) => new Date(now.getTime() + h * 3_600_000);

test("digest lists what falls inside the window and counts overdue work", () => {
  const digest = buildOwnerDigest({
    events: [
      { startsAt: hours(2), title: "Supplier call" },
      { startsAt: hours(50), title: "Too far away" },
    ],
    followupsNeedingCheck: [
      { label: "Acme quote", stateLabel: "Needs your check" },
    ],
    now,
    openTasks: [{ dueAt: hours(5), priority: "high", title: "Send invoice" }],
    overdueTasks: 2,
    timers: [],
    timeZone: "Africa/Accra",
  });
  assert.equal(digest.counts.events, 1);
  assert.equal(digest.counts.overdueTasks, 2);
  assert.ok(digest.lines.some((line) => line.includes("Supplier call")));
  assert.ok(!digest.lines.some((line) => line.includes("Too far away")));
  assert.ok(digest.lines.some((line) => line.includes("Acme quote")));
});

test("an empty window says nothing needs the owner", () => {
  const digest = buildOwnerDigest({
    events: [],
    followupsNeedingCheck: [],
    now,
    openTasks: [],
    overdueTasks: 0,
    timers: [],
    timeZone: "UTC",
  });
  assert.deepEqual(digest.lines, ["Nothing needs you in this window."]);
});
