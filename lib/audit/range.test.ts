import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAuditRange } from "@/lib/audit/range";

const now = new Date("2026-12-11T00:00:00Z");

describe("audit range", () => {
  it("defaults to the last 90 days", () => {
    const range = parseAuditRange(new URLSearchParams(), now);
    assert.ok("from" in range);
    assert.equal(range.to.toISOString(), now.toISOString());
    assert.equal(
      range.from.toISOString(),
      new Date("2026-09-12T00:00:00Z").toISOString()
    );
  });

  it("refuses a range over a year or ending before it starts", () => {
    assert.ok(
      "error" in
        parseAuditRange(
          new URLSearchParams({
            from: "2024-01-01T00:00:00Z",
            to: "2026-01-01T00:00:00Z",
          }),
          now
        )
    );
    assert.ok(
      "error" in
        parseAuditRange(
          new URLSearchParams({
            from: "2026-02-01T00:00:00Z",
            to: "2026-01-01T00:00:00Z",
          }),
          now
        )
    );
  });

  it("refuses a value that is not a date", () => {
    assert.ok(
      "error" in parseAuditRange(new URLSearchParams({ from: "soon" }), now)
    );
  });
});
