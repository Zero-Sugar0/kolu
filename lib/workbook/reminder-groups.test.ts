import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collapseReminders } from "@/lib/workbook/reminder-groups";

describe("collapseReminders", () => {
  it("keeps one row per source and counts the sent nudges", () => {
    const collapsed = collapseReminders([
      {
        cron: null,
        error: null,
        fireAt: "2026-12-31T08:00:00.000Z",
        firedAt: "2026-12-31T08:00:00.000Z",
        id: "a",
        idempotencyKey:
          "call:1:call:1:0:on_due:hop:0:2026-12-31T08:00:00.000Z:spent:a",
        kind: "followup",
        label: "Follow-up check: call:1",
        payload: JSON.stringify({
          commitmentKey: "call:1:0",
          followupKey: "call:1",
          hop: 0,
          stage: "on_due",
          targetAt: "2026-12-31T08:00:00.000Z",
        }),
        result: "sent",
        status: "done",
      },
      {
        cron: null,
        error: null,
        fireAt: "2026-12-31T09:00:00.000Z",
        firedAt: "2026-12-31T09:00:00.000Z",
        id: "b",
        idempotencyKey:
          "call:1:call:1:0:on_due:hop:0:2026-12-31T09:00:00.000Z:spent:b",
        kind: "followup",
        label: "Follow-up check: call:1",
        payload: JSON.stringify({
          commitmentKey: "call:1:0",
          followupKey: "call:1",
          hop: 0,
          stage: "on_due",
          targetAt: "2026-12-31T09:00:00.000Z",
        }),
        result: "sent",
        status: "done",
      },
    ]);
    assert.equal(collapsed.length, 1);
    assert.equal(collapsed[0]?.id, "b");
    assert.equal(collapsed[0]?.nudgeCount, 2);
    assert.equal(collapsed[0]?.lastSentAt, "2026-12-31T09:00:00.000Z");
    assert.equal(collapsed[0]?.status, "done");
  });
});
