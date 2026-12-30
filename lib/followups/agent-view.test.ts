import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { followupToolResult } from "@/lib/followups/agent-view";
import type { FollowupsTabData } from "@/lib/followups/query";

const row = {
  createdAt: "2026-12-10T10:00:00.000Z",
  itemsDone: 1,
  itemsTotal: 3,
  key: "meeting:abc",
  label: "Meeting",
  loopStage: null,
  state: "working" as const,
  stateLabel: "Working on it",
  updatedAt: "2026-12-10T10:05:00.000Z",
};

function data(overrides: Partial<FollowupsTabData> = {}): FollowupsTabData {
  return {
    page: 1,
    pageCount: 1,
    rows: [row],
    selected: null,
    total: 1,
    ...overrides,
  };
}

describe("followupToolResult", () => {
  it("lists each follow-up with its status and progress", () => {
    const result = followupToolResult(data());
    assert.deepEqual(result.followups[0], {
      createdAt: row.createdAt,
      itemsDone: 1,
      itemsTotal: 3,
      key: "meeting:abc",
      label: "Meeting",
      status: "Working on it",
    });
    assert.equal(result.total, 1);
    assert.equal(result.selected, null);
  });

  it("gives the full detail for one follow-up, with each action's state", () => {
    const result = followupToolResult(
      data({
        selected: {
          ...row,
          checkNote:
            "Could not confirm 1 step(s) from an earlier run. Please check them.",
          commitments: [],
          decisions: [],
          error:
            "Could not confirm 1 step(s) from an earlier run. Please check them.",
          items: [
            {
              index: 0,
              kind: "Task",
              reason: null,
              state: "check",
              title: "Send the policy",
              where: { href: "/x", label: "y" },
            },
          ],
          needsVerifiedEmail: false,
          outcome: null,
          recap: null,
          recapApprovalMode: null,
          recapApprovalReason: null,
          recapApprovedBy: null,
          recapStatus: null,
          skipReason: null,
          state: "check",
          stateLabel: "Needs your check",
          summary: "Agreed to send the policy.",
          unresolvedParticipants: [],
        },
      })
    );
    assert.equal(result.selected?.summary, "Agreed to send the policy.");
    assert.equal(
      result.selected?.checkNote?.startsWith("Could not confirm"),
      true
    );
    assert.deepEqual(result.selected?.items, [
      { kind: "Task", state: "check", title: "Send the policy" },
    ]);
  });

  it("shows an error only when the follow-up failed", () => {
    const base = {
      ...row,
      checkNote: null,
      commitments: [],
      decisions: [],
      error: "Owner summary not delivered.",
      items: [],
      needsVerifiedEmail: false,
      outcome: null,
      recap: null,
      recapApprovalMode: null,
      recapApprovalReason: null,
      recapApprovedBy: null,
      recapStatus: null,
      skipReason: null,
      state: "done" as const,
      stateLabel: "Done",
      summary: null,
      unresolvedParticipants: [],
    };
    assert.equal(
      followupToolResult(data({ selected: { ...base, state: "done" } }))
        .selected?.error,
      null
    );
    assert.equal(
      followupToolResult(
        data({ selected: { ...base, state: "failed", stateLabel: "Failed" } })
      ).selected?.error,
      "Owner summary not delivered."
    );
  });

  it("never includes draft messages or the raw plan", () => {
    const serialised = JSON.stringify(followupToolResult(data()));
    assert.doesNotMatch(serialised, /draft|payload|plan/);
  });
});
