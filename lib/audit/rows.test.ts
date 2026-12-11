import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { auditCsv, auditRows, csvCell } from "@/lib/audit/rows";

describe("audit rows", () => {
  it("orders everything by time and names who acted", () => {
    const rows = auditRows({
      actions: [
        {
          createdAt: new Date("2026-12-10T10:00:00Z"),
          error: null,
          missionTitle: "Chase invoice 118",
          output: { ok: true },
          status: "succeeded",
          toolName: "emailSend",
        },
      ],
      approvals: [
        {
          action: "pay",
          createdAt: new Date("2026-12-09T09:00:00Z"),
          decidedAt: new Date("2026-12-09T09:30:00Z"),
          decisionNote: null,
          missionTitle: null,
          status: "approved",
          summary: "Pay supplier",
        },
      ],
      notes: [],
    });
    assert.equal(rows[0].actor, "Owner");
    assert.equal(rows[1].action, "emailSend");
    assert.equal(rows[1].actor, "Yed");
  });

  it("marks a pending approval as waiting for the owner", () => {
    const [row] = auditRows({
      actions: [],
      approvals: [
        {
          action: "delete",
          createdAt: new Date("2026-12-09T09:00:00Z"),
          decidedAt: null,
          decisionNote: null,
          missionTitle: "Clean up",
          status: "pending",
          summary: "Delete old file",
        },
      ],
      notes: [],
    });
    assert.equal(row.actor, "Yed (waiting for owner)");
    assert.equal(row.outcome, "pending");
  });

  it("escapes quotes and blocks spreadsheet formulas", () => {
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell("=HYPERLINK(1)"), `"'=HYPERLINK(1)"`);
  });

  it("writes a header and one line per row", () => {
    const csv = auditCsv(
      auditRows({
        actions: [],
        approvals: [],
        notes: [
          {
            createdAt: new Date("2026-12-10T10:00:00Z"),
            kind: "note",
            missionTitle: "Chase",
            summary: "Waiting for INV-118",
          },
        ],
      })
    );
    const lines = csv.trim().split("\r\n");
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^"time \(UTC\)"/);
    assert.match(lines[1], /"Waiting for INV-118"/);
  });
});
