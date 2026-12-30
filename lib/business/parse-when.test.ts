import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseOwnerDateTime } from "@/lib/business/parse-when";

describe("parseOwnerDateTime", () => {
  it("reads a date-only value as midnight in the owner's zone", () => {
    const parsed = parseOwnerDateTime("2026-12-10", "America/New_York");
    assert.equal(parsed?.toISOString(), "2026-12-10T05:00:00.000Z");
  });

  it("reads an offset-less time in the owner's zone", () => {
    const parsed = parseOwnerDateTime(
      "2026-12-10T09:30:00",
      "America/New_York"
    );
    assert.equal(parsed?.toISOString(), "2026-12-10T14:30:00.000Z");
  });

  it("keeps an instant that already has an offset", () => {
    const parsed = parseOwnerDateTime(
      "2026-12-10T09:30:00Z",
      "America/New_York"
    );
    assert.equal(parsed?.toISOString(), "2026-12-10T09:30:00.000Z");
  });
});
