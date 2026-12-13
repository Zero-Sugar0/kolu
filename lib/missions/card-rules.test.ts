import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CARD_POLL_MS,
  isTerminalMissionStatus,
  latestMissionUpdateIds,
  missionPollMs,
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
  it("treats completed, failed and stopped as finished, and does not poll them", () => {
    assert.equal(isTerminalMissionStatus("completed"), true);
    assert.equal(isTerminalMissionStatus("active"), false);
    assert.equal(missionPollMs("failed"), 0);
    assert.equal(missionPollMs("waiting"), CARD_POLL_MS);
  });
});
