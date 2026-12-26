import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  effectiveEnd,
  endFromDuration,
  findConflicts,
  overlaps,
} from "@/lib/calendar/conflicts";

const at = (iso: string) => new Date(iso);

describe("overlaps", () => {
  it("counts overlap, and treats back-to-back events as no conflict", () => {
    const a = {
      end: at("2026-12-10T11:00:00Z"),
      start: at("2026-12-10T10:00:00Z"),
    };
    assert.equal(
      overlaps(a, {
        end: at("2026-12-10T10:30:00Z"),
        start: at("2026-12-10T10:15:00Z"),
      }),
      true
    );
    assert.equal(
      overlaps(a, {
        end: at("2026-12-10T12:00:00Z"),
        start: at("2026-12-10T11:00:00Z"),
      }),
      false
    );
  });
});

describe("effectiveEnd", () => {
  it("uses 30 minutes when an event has no end time", () => {
    const start = at("2026-12-10T10:00:00Z");
    assert.equal(
      effectiveEnd({ endsAt: null, startsAt: start }).toISOString(),
      "2026-12-10T10:30:00.000Z"
    );
  });
});

describe("findConflicts", () => {
  const events = [
    {
      endsAt: at("2026-12-10T11:00:00Z"),
      id: "a",
      startsAt: at("2026-12-10T10:00:00Z"),
    },
    { endsAt: null, id: "b", startsAt: at("2026-12-10T12:00:00Z") },
  ];
  it("returns the events a candidate would clash with", () => {
    const hits = findConflicts(
      { end: at("2026-12-10T10:30:00Z"), start: at("2026-12-10T10:15:00Z") },
      events
    );
    assert.deepEqual(
      hits.map((event) => event.id),
      ["a"]
    );
  });
  it("ignores the event being changed, and an event with no end that is not in the way", () => {
    assert.deepEqual(
      findConflicts(
        { end: at("2026-12-10T10:30:00Z"), start: at("2026-12-10T10:15:00Z") },
        events,
        "a"
      ),
      []
    );
    assert.deepEqual(
      findConflicts(
        { end: at("2026-12-10T13:00:00Z"), start: at("2026-12-10T11:00:00Z") },
        events
      ),
      [events[1]]
    );
  });
});

describe("endFromDuration", () => {
  it("adds the minutes to the start", () => {
    assert.equal(
      endFromDuration(at("2026-12-10T10:00:00Z"), 90).toISOString(),
      "2026-12-10T11:30:00.000Z"
    );
  });
});
