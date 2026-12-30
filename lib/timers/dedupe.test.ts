import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deriveTimerIdempotencyKey,
  normalizeTimerText,
  TIMER_DEDUPE_WINDOW_MS,
  timersMatchForDedupe,
} from "@/lib/timers/dedupe";

describe("timer dedupe helpers", () => {
  it("normalizes labels and payloads before comparing them", () => {
    assert.equal(normalizeTimerText("  Check   Build "), "check build");
  });

  it("derives the same key for the same timer request", () => {
    const input = {
      chatId: "chat-1",
      delaySeconds: 90,
      kind: "reminder",
      label: "Follow up",
      payload: "Ask about the invoice",
      userId: "user-1",
    };
    assert.equal(
      deriveTimerIdempotencyKey(input),
      deriveTimerIdempotencyKey(input)
    );
  });

  it("matches a scheduled timer inside the fire window", () => {
    const fireAt = new Date("2026-12-27T12:00:00Z");
    assert.equal(
      timersMatchForDedupe(
        {
          chatId: "chat-1",
          fireAt,
          kind: "reminder",
          label: "Follow up",
          payload: "Ask about the invoice",
          status: "scheduled",
        },
        {
          chatId: "chat-1",
          fireAt: new Date(fireAt.getTime() + TIMER_DEDUPE_WINDOW_MS - 1),
          kind: "reminder",
          label: " follow up ",
          payload: "Ask about the invoice",
        }
      ),
      true
    );
  });

  it("does not match a finished timer or a different chat", () => {
    const fireAt = new Date("2026-12-27T12:00:00Z");
    assert.equal(
      timersMatchForDedupe(
        {
          chatId: "chat-1",
          fireAt,
          kind: "reminder",
          label: "Follow up",
          payload: "Ask about the invoice",
          status: "done",
        },
        {
          chatId: "chat-1",
          fireAt,
          kind: "reminder",
          label: "Follow up",
          payload: "Ask about the invoice",
        }
      ),
      false
    );
    assert.equal(
      timersMatchForDedupe(
        {
          chatId: "chat-1",
          fireAt,
          kind: "reminder",
          label: "Follow up",
          payload: "Ask about the invoice",
          status: "scheduled",
        },
        {
          chatId: "chat-2",
          fireAt,
          kind: "reminder",
          label: "Follow up",
          payload: "Ask about the invoice",
        }
      ),
      false
    );
  });
});
