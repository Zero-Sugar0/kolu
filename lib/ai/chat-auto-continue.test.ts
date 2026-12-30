import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  lastStepParts,
  shouldContinueAfterApproval,
  shouldSendChatAutomatically,
} from "./chat-auto-continue";

const approvedCall = {
  approval: { approved: true, id: "approval-1" },
  state: "approval-responded",
  toolCallId: "call-1",
  type: "tool-callPlace",
};

const deniedCall = {
  approval: { approved: false, id: "approval-2" },
  state: "approval-responded",
  toolCallId: "call-2",
  type: "tool-callPlace",
};

function decide(
  messages: Parameters<typeof shouldSendChatAutomatically>[0]["messages"],
  continuedApprovals = new Set<string>(),
  continuedQuestionnaires = new Set<string>()
) {
  return shouldSendChatAutomatically({
    continuedApprovals,
    continuedQuestionnaires,
    messages,
  });
}

describe("shouldContinueAfterApproval", () => {
  it("continues only after the owner approved the call", () => {
    assert.equal(shouldContinueAfterApproval(approvedCall), true);
    assert.equal(shouldContinueAfterApproval(deniedCall), false);
    assert.equal(
      shouldContinueAfterApproval({
        ...approvedCall,
        state: "approval-requested",
      }),
      false
    );
  });
});

describe("shouldSendChatAutomatically", () => {
  it("returns true once for a new approval-responded part", () => {
    const continuedApprovals = new Set<string>();
    const messages = [
      {
        parts: [approvedCall],
        role: "assistant",
      },
    ];

    assert.equal(decide(messages, continuedApprovals), true);
    assert.equal(decide(messages, continuedApprovals), false);
  });

  it("returns false after continuation even if the prior step still holds approval-responded", () => {
    const continuedApprovals = new Set<string>();
    const pending = [
      {
        parts: [{ type: "step-start" }, approvedCall],
        role: "assistant",
      },
    ];
    assert.equal(decide(pending, continuedApprovals), true);

    const continued = [
      {
        parts: [
          { type: "step-start" },
          approvedCall,
          { type: "step-start" },
          {
            output: { placed: true },
            state: "output-available",
            toolCallId: "call-1",
            type: "tool-callPlace",
          },
          { text: "The call is placed.", type: "text" },
        ],
        role: "assistant",
      },
    ];

    assert.equal(decide(continued, continuedApprovals), false);
    assert.equal(decide(continued, new Set<string>()), false);
  });

  it("does not auto-continue a denial", () => {
    assert.equal(
      decide([
        {
          parts: [deniedCall],
          role: "assistant",
        },
      ]),
      false
    );
  });

  it("continues a questionnaire answer once", () => {
    const continuedQuestionnaires = new Set<string>();
    const messages = [
      {
        parts: [
          {
            output: { answers: [{ name: "goal" }] },
            state: "output-available",
            toolCallId: "q1",
            type: "tool-askQuestionnaire",
          },
        ],
        role: "assistant",
      },
    ];

    assert.equal(
      decide(messages, new Set<string>(), continuedQuestionnaires),
      true
    );
    assert.equal(
      decide(messages, new Set<string>(), continuedQuestionnaires),
      false
    );
  });
});

describe("lastStepParts", () => {
  it("keeps only the parts after the latest step-start", () => {
    assert.deepEqual(
      lastStepParts([
        { type: "step-start" },
        approvedCall,
        { type: "step-start" },
        { text: "Done", type: "text" },
      ]),
      [{ text: "Done", type: "text" }]
    );
  });
});
