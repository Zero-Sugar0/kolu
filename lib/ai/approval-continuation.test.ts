import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  continuationAlreadyPersisted,
  incomingContinuationIds,
  lastAssistantMessageId,
} from "./approval-continuation";

const requested = {
  id: "asst-1",
  parts: [
    {
      state: "approval-requested",
      toolCallId: "call-1",
      type: "tool-callPlace",
    },
  ],
  role: "assistant",
};

const decided = {
  id: "asst-1",
  parts: [
    {
      approval: { approved: true },
      state: "approval-responded",
      toolCallId: "call-1",
      type: "tool-callPlace",
    },
  ],
  role: "assistant",
};

const continued = {
  id: "asst-2",
  parts: [
    {
      output: { placed: true },
      state: "output-available",
      toolCallId: "call-1",
      type: "tool-callPlace",
    },
    { text: "The call is placed.", type: "text" },
  ],
  role: "assistant",
};

describe("continuationAlreadyPersisted", () => {
  it("lets the first approval continuation run", () => {
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [decided],
        savedMessages: [requested],
      }),
      false
    );
  });

  it("skips a repeat continuation after the tool result is stored", () => {
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [decided, continued],
        savedMessages: [decided, continued],
      }),
      true
    );
  });

  it("skips a repeat continuation after a later assistant reply is stored", () => {
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [decided],
        savedMessages: [
          decided,
          {
            id: "asst-2",
            parts: [{ text: "The call is placed.", type: "text" }],
            role: "assistant",
          },
        ],
      }),
      true
    );
  });

  it("lets a decided approval retry when no continuation reply was saved", () => {
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [decided],
        savedMessages: [decided],
      }),
      false
    );
  });

  it("skips a questionnaire continuation that already has a later reply", () => {
    const answered = {
      id: "asst-q",
      parts: [
        {
          output: { answers: [{ name: "goal" }] },
          state: "output-available",
          toolCallId: "q1",
          type: "tool-askQuestionnaire",
        },
      ],
      role: "assistant",
    };
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [answered],
        savedMessages: [answered],
      }),
      false
    );
    assert.equal(
      continuationAlreadyPersisted({
        incomingMessages: [answered],
        savedMessages: [
          answered,
          {
            id: "asst-q2",
            parts: [{ text: "Thanks.", type: "text" }],
            role: "assistant",
          },
        ],
      }),
      true
    );
  });
});

describe("incomingContinuationIds", () => {
  it("collects decided approval and questionnaire call ids", () => {
    assert.deepEqual(incomingContinuationIds([decided]), ["call-1"]);
  });
});

describe("lastAssistantMessageId", () => {
  it("returns the latest assistant message id", () => {
    assert.equal(
      lastAssistantMessageId([
        { id: "user-1", role: "user" },
        { id: "asst-1", role: "assistant" },
        { id: "asst-2", role: "assistant" },
      ]),
      "asst-2"
    );
  });
});
