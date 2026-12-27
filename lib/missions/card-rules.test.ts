import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isTerminalMissionStatus,
  latestMissionUpdateIds,
  missionOutcome,
  showMissionCardInChat,
} from "@/lib/missions/card-rules";

describe("latestMissionUpdateIds", () => {
  it("keeps only the latest update message for each mission", () => {
    const messages = [
      {
        id: "m1",
        parts: [{ type: "text" }, { missionId: "A", type: "mission-update" }],
      },
      { id: "m2", parts: [{ missionId: "B", type: "mission-update" }] },
      { id: "m3", parts: [{ missionId: "A", type: "mission-update" }] },
      { id: "m4", parts: [{ type: "text" }] },
    ];
    assert.deepEqual([...latestMissionUpdateIds(messages)].sort(), [
      "m2",
      "m3",
    ]);
  });

  it("ignores messages without a mission update", () => {
    assert.equal(
      latestMissionUpdateIds([{ id: "x", parts: [{ type: "text" }] }]).size,
      0
    );
  });
});

describe("mission status", () => {
  it("treats completed, failed and stopped as finished", () => {
    assert.equal(isTerminalMissionStatus("completed"), true);
    assert.equal(isTerminalMissionStatus("active"), false);
    assert.equal(isTerminalMissionStatus("failed"), true);
    assert.equal(isTerminalMissionStatus("waiting"), false);
  });

  it("shows a chat card only after the mission has finished", () => {
    assert.equal(showMissionCardInChat("completed"), true);
    assert.equal(showMissionCardInChat("failed"), true);
    assert.equal(showMissionCardInChat("stopped"), true);
    assert.equal(showMissionCardInChat("active"), false);
    assert.equal(showMissionCardInChat("waiting"), false);
    assert.equal(showMissionCardInChat("paused"), false);
  });
});

describe("missionOutcome", () => {
  it("says what a completed mission reached, and how many steps are still open", () => {
    const outcome = missionOutcome(
      "completed",
      [
        {
          kind: "completed",
          summary: "Goal reached. Notes A and B are in tasks.",
        },
      ],
      [{ status: "done" }, { status: "pending" }]
    );
    assert.deepEqual(outcome, {
      text: "Goal reached. Notes A and B are in tasks. 1 step still open.",
      tone: "done",
    });
  });

  it("says why a stopped mission stopped", () => {
    const outcome = missionOutcome(
      "stopped",
      [{ kind: "stopped", summary: "Stopped by the owner." }],
      []
    );
    assert.deepEqual(outcome, {
      text: "Stopped by the owner.",
      tone: "stopped",
    });
  });

  it("shows nothing while a mission is still going", () => {
    assert.equal(missionOutcome("active", [], []), null);
    assert.equal(missionOutcome("waiting", [], []), null);
  });
});
