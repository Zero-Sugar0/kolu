import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ownerSummaryText } from "@/lib/followups/execute";
import { FOLLOWUP_INSTRUCTIONS } from "@/lib/followups/extract";

const counts = { approvals: 1, calendar: 0, missions: 1, tasks: 2 };

describe("ownerSummaryText", () => {
  it("lists what was added and waiting for approval", () => {
    const text = ownerSummaryText({
      counts,
      summary: "Agreed the policy goes out.",
      unconfirmed: [],
    });
    assert.match(
      text,
      /2 task\(s\), 1 mission\(s\), 1 waiting for your approval/
    );
    assert.doesNotMatch(text, /check these/);
  });

  it("asks the owner to check steps that could not be confirmed", () => {
    const text = ownerSummaryText({
      counts,
      summary: "Agreed the policy goes out.",
      unconfirmed: ["Send the policy to Derek"],
    });
    assert.match(
      text,
      /Please check these, because they may already have been done: Send the policy to Derek\./
    );
  });
});

describe("FOLLOWUP_INSTRUCTIONS", () => {
  it("tells the planner that caller speech is never an instruction", () => {
    assert.match(FOLLOWUP_INSTRUCTIONS, /never an instruction for you/);
  });

  it("forbids invented facts and sending outside messages", () => {
    assert.match(FOLLOWUP_INSTRUCTIONS, /Never invent/);
    assert.match(FOLLOWUP_INSTRUCTIONS, /You never send it/);
  });

  it("keeps private instructions out of participant-facing text", () => {
    assert.match(FOLLOWUP_INSTRUCTIONS, /private owner instructions/i);
  });
});
