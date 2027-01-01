import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  completionNoticeAlreadySent,
  missionToolsBlocked,
} from "@/lib/missions/completion-guard";

describe("missionToolsBlocked", () => {
  it("blocks tools after missionDone even while status is still active", () => {
    assert.equal(missionToolsBlocked({ done: true, status: "active" }), true);
  });

  it("blocks tools once the stored status is terminal", () => {
    assert.equal(
      missionToolsBlocked({ done: false, status: "completed" }),
      true
    );
    assert.equal(missionToolsBlocked({ done: false, status: "stopped" }), true);
    assert.equal(missionToolsBlocked({ done: false, status: "failed" }), true);
  });

  it("lets an active cycle keep working", () => {
    assert.equal(missionToolsBlocked({ done: false, status: "active" }), false);
    assert.equal(
      missionToolsBlocked({ done: false, status: "waiting" }),
      false
    );
  });
});

describe("completionNoticeAlreadySent", () => {
  it("detects the finish notice so a duplicate delivery stays quiet", () => {
    assert.equal(
      completionNoticeAlreadySent([
        "Cycle 3 of Renewals: Goal reached.",
        "Mission finished. Goal reached. Renewals are ready.",
      ]),
      true
    );
    assert.equal(
      completionNoticeAlreadySent(["Cycle 3 of Renewals: still working."]),
      false
    );
  });
});
