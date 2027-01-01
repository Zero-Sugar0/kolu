import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldReplayMissionAction } from "@/lib/missions/action-replay";

describe("shouldReplayMissionAction", () => {
  it("does not replay memory reads, so a later write is visible", () => {
    assert.equal(shouldReplayMissionAction("readMemoryFile"), false);
    assert.equal(shouldReplayMissionAction("searchMemoryFiles"), false);
    assert.equal(shouldReplayMissionAction("listMemoryFiles"), false);
    assert.equal(shouldReplayMissionAction("listTasks"), false);
  });

  it("still replays writes and owner notices", () => {
    assert.equal(shouldReplayMissionAction("writeMemoryFile"), true);
    assert.equal(shouldReplayMissionAction("editMemoryFile"), true);
    assert.equal(shouldReplayMissionAction("notifyOwner"), true);
    assert.equal(shouldReplayMissionAction("callPlace"), true);
  });
});
