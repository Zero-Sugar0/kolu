import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHAT_MAX_STEPS,
  EVENT_MAX_STEPS,
  RECIPE_MAX_STEPS,
  TIMER_MAX_STEPS,
} from "@/lib/ai/budgets";
import { capHandoffNote, detectStall, inspectLoop } from "@/lib/ai/loop-guard";

describe("step budgets", () => {
  it("uses production caps for chat, events, recipes and timers", () => {
    assert.equal(CHAT_MAX_STEPS >= 40 && CHAT_MAX_STEPS <= 60, true);
    assert.equal(EVENT_MAX_STEPS, 40);
    assert.equal(RECIPE_MAX_STEPS >= 24 && RECIPE_MAX_STEPS <= 32, true);
    assert.equal(TIMER_MAX_STEPS, 16);
  });
});

describe("stall detection", () => {
  it("detects the same tool and arguments twice in a row", () => {
    const reason = detectStall([
      { toolCalls: [{ input: { q: "a" }, toolName: "search" }] },
      { toolCalls: [{ input: { q: "a" }, toolName: "search" }] },
    ]);
    assert.match(reason ?? "", /Repeated the same tool call/);
  });

  it("does not stall when arguments change", () => {
    assert.equal(
      detectStall([
        { toolCalls: [{ input: { q: "a" }, toolName: "search" }] },
        { toolCalls: [{ input: { q: "b" }, toolName: "search" }] },
      ]),
      null
    );
  });
});

describe("cap handoff", () => {
  it("marks a finished loop as finished", () => {
    const inspection = inspectLoop({
      maxSteps: 10,
      steps: [{ text: "done", toolCalls: [] }],
    });
    assert.equal(inspection.stoppedBy, "finished");
    assert.equal(
      capHandoffNote({ inspection, surface: "chat", text: "All done." }),
      "All done."
    );
  });

  it("never claims completion when the step cap is hit", () => {
    const inspection = inspectLoop({
      maxSteps: 2,
      steps: [{ text: "partial" }, { text: "still working" }],
    });
    assert.equal(inspection.stoppedBy, "step-cap");
    const text = capHandoffNote({
      inspection,
      surface: "event",
      text: "Updated the ticket.",
    });
    assert.match(text, /hit its 2-step cap/);
    assert.match(text, /not a completed result/);
  });
});
