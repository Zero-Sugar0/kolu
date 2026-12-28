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

  it("scopes mission approval requests and grants permission-only approvals", () => {
    const nativeTools = source("lib/missions/native-tools.ts");
    const approvals = source("lib/ai/tools/approvals.ts");
    const planner = source("lib/missions/planner.ts");
    const steps = source("lib/missions/steps.ts");
    assert.match(nativeTools, /createApprovalTools\(userId, missionId\)/);
    assert.match(approvals, /missionId: missionId \?\? null/);
    assert.match(planner, /nativeMissionTools\([\s\S]*mission\.id/);
    assert.match(planner, /describeDecidedApprovals/);
    assert.match(planner, /APPROVAL_DECISION_INSTRUCTION/);
    assert.match(steps, /isPermissionOnlyApproval/);
    assert.match(steps, /status: "granted"/);
    assert.match(steps, /recordApprovalDecisionStep/);
  });

  it("checks live plan steps before missionDone", () => {
    const planner = source("lib/missions/planner.ts");
    assert.match(planner, /await openPlanSteps\(mission\.id\)/);
    assert.doesNotMatch(
      planner,
      /if \(openSteps > 0\) \{\s*return \{\s*error: `\$\{openSteps\} plan step/
    );
  });

  it("returns the created plan id and step ids from missionPlan", () => {
    const planner = source("lib/missions/planner.ts");
    assert.match(planner, /planId: created\.plan\.id/);
    assert.match(planner, /id: step\.id/);
    assert.match(planner, /position: step\.position/);
    assert.match(planner, /title: step\.title/);
    assert.doesNotMatch(planner, /steps: created\.steps\.length/);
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

  it("sends the stop signal only when cancel fails", () => {
    const service = source("lib/missions/service.ts");
    assert.match(
      service,
      /try \{\s*await cancelMissionRun\(row\.runId\);\s*\} catch \{\s*await signalMission\(row\.runId, id, \{ reason, type: "stop" \}\)/
    );
    assert.doesNotMatch(
      service,
      /await cancelMissionRun\(row\.runId\)\.catch\(\(\) => undefined\);\s*await signalMission\(row\.runId, id, \{ reason, type: "stop" \}\)/
    );
  });

  it("treats a rules notify failure as best-effort", () => {
    const service = source("lib/missions/service.ts");
    assert.match(
      service,
      /await signalMission\(row\.runId, id, \{ type: "rules" \}\)\.catch\(\s*\(\) => undefined\s*\)/
    );
  });
});
