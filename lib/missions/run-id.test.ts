import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bareRunId,
  isSameMissionRun,
  workflowIdFor,
} from "@/lib/missions/run-id";

const stored =
  "mission-0960b30c-75bc-47dc-aebd-80d715ee7035-b5ea7ef8-c363-4b69-a59e-fab26e9b2a29";

describe("isSameMissionRun", () => {
  it("treats the mission's stored id and the workflow's prefixed id as the same run", () => {
    // This is the mismatch that ended every run after its first step.
    assert.equal(isSameMissionRun(stored, `wfr_${stored}`), true);
    assert.equal(isSameMissionRun(`wfr_${stored}`, stored), true);
  });

  it("keeps two different runs apart", () => {
    assert.equal(isSameMissionRun(stored, "wfr_mission-other-run"), false);
    assert.equal(isSameMissionRun(stored, "wfr_mission-0960b30c-old"), false);
  });

  it("never matches a missing id", () => {
    assert.equal(isSameMissionRun(null, stored), false);
    assert.equal(isSameMissionRun(stored, undefined), false);
    assert.equal(isSameMissionRun("", ""), false);
  });
});

describe("workflowIdFor", () => {
  it("gives the id the workflow SDK knows the run by, whichever form it is given", () => {
    assert.equal(workflowIdFor(stored), `wfr_${stored}`);
    assert.equal(workflowIdFor(`wfr_${stored}`), `wfr_${stored}`);
  });
});

describe("bareRunId", () => {
  it("strips the SDK prefix so the cycle update matches the stored id", () => {
    assert.equal(bareRunId(`wfr_${stored}`), stored);
    assert.equal(bareRunId(stored), stored);
  });
});
