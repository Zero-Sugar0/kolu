import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const root = process.cwd();

function source(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("mission reliability wiring", () => {
  it("runs approved native tools, not only Composio apps", () => {
    const steps = source("lib/missions/steps.ts");
    assert.match(steps, /nativeMissionTools\(/);
    assert.match(steps, /finishApprovalSend\(\s*approvalId,\s*"failed"/);
  });

  it("checks live plan steps before missionDone", () => {
    const planner = source("lib/missions/planner.ts");
    assert.match(planner, /await openPlanSteps\(mission\.id\)/);
    assert.doesNotMatch(
      planner,
      /if \(openSteps > 0\) \{\s*return \{\s*error: `\$\{openSteps\} plan step/
    );
  });

  it("lets a failed cycle throw so the workflow can retry", () => {
    const steps = source("lib/missions/steps.ts");
    assert.match(steps, /throw error;/);
    assert.doesNotMatch(
      steps,
      /return \{ approvalIds: \[\], done: false, modelSteps: 0, summary: "" \}/
    );
  });

  it("computes the credit-block wait inside the cycle step", () => {
    const workflow = source("lib/missions/workflow.ts");
    assert.match(workflow, /blockedWaitMinutes/);
    assert.doesNotMatch(
      workflow,
      /minutesUntilRetry\(result\.resetsAt, Date\.now\(\)\)/
    );
  });

  it("keeps the original approval wait step names", () => {
    const workflow = source("lib/missions/workflow.ts");
    assert.match(workflow, /approval-status/);
    assert.match(workflow, /missionApprovalToken/);
    assert.match(workflow, /handleApproval/);
  });

  it("signals the workflow run with the SDK run id prefix", () => {
    const signals = source("lib/missions/signals.ts");
    assert.match(signals, /workflowIdFor\(runId\)/);
  });
});
