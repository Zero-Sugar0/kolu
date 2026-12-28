import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appendChatMessage,
  chatMessageFromRecallEvent,
  chatSummary,
} from "@/lib/meetings/chat";

const EVENT = {
  data: {
    data: {
      data: { text: "Can you share the pricing?", to: "everyone" },
      participant: { id: 7, name: "Ama Mensah" },
      timestamp: { absolute: "2026-12-28T00:10:00.000Z", relative: 12.5 },
    },
  },
  event: "participant_events.chat_message",
};

describe("chatMessageFromRecallEvent", () => {
  it("reads the nested Recall chat payload", () => {
    assert.deepEqual(chatMessageFromRecallEvent(EVENT, "msg_chat_1"), {
      id: "msg_chat_1",
      participantId: 7,
      receivedAt: "2026-12-28T00:10:00.000Z",
      speaker: "Ama Mensah",
      text: "Can you share the pricing?",
      to: "everyone",
    });
  });

  it("ignores other events and empty chat text", () => {
    assert.equal(
      chatMessageFromRecallEvent({ ...EVENT, event: "transcript.data" }),
      null
    );
    assert.equal(
      chatMessageFromRecallEvent({
        ...EVENT,
        data: { data: { ...EVENT.data.data, data: { text: "   " } } },
      }),
      null
    );
  });
});

describe("appendChatMessage", () => {
  it("stores a new message and skips a retry with the same id", () => {
    const first = chatMessageFromRecallEvent(EVENT, "msg_chat_1");
    assert.ok(first);
    const stored = appendChatMessage([], first);
    assert.equal(stored.length, 1);
    assert.equal(appendChatMessage(stored, first), stored);
  });
});

describe("chatSummary", () => {
  it("lists recent chat so the agent can read typed messages", () => {
    const first = chatMessageFromRecallEvent(EVENT, "msg_chat_1");
    assert.ok(first);
    const text = chatSummary([first]);
    assert.match(text, /Recent meeting chat/);
    assert.match(text, /Ama Mensah: Can you share the pricing\?/);
  });

  it("is empty when nobody has typed", () => {
    assert.equal(chatSummary([]), "");
  });
});
