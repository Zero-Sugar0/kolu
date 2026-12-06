import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describePlan } from "@/lib/missions/plan-view";

describe("describePlan", () => {
  it("asks for a plan first when there is none", () => {
    assert.match(describePlan(null), /missionPlan/);
  });

  it("points at the first open step and not at finishing", () => {
    const text = describePlan({
      plan: { objective: "x" },
      steps: [
        { position: 1, status: "done", title: "Gather leads" },
        { position: 2, status: "open", title: "Draft the email" },
      ],
    });
    assert.match(text, /2\. \[open\] Draft the email/);
    assert.match(text, /Work the first open step/);
    assert.doesNotMatch(text, /Every step is done/);
  });

  it("says to finish when every step is done", () => {
    const text = describePlan({
      plan: { objective: "x" },
      steps: [{ position: 1, status: "done", title: "Gather leads" }],
    });
    assert.match(text, /Every step is done/);
  });
});
