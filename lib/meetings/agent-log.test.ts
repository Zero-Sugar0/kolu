import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { meetingAgentLog } from "@/lib/meetings/agent-log";

describe("meetingAgentLog", () => {
  it("reads a Deepgram failure from a bot output log", () => {
    assert.deepEqual(
      meetingAgentLog({
        data: {
          bot_id: "bot-1",
          log: {
            created_at: "2026-12-28T00:00:00Z",
            level: "error",
            message: 'dg-error: FAILED_TO_THINK "invalid schema"',
            output_id: "out-1",
          },
        },
        event: "bot.output_log",
      }),
      {
        botId: "bot-1",
        event: "bot.output_log",
        level: "error",
        message: 'dg-error: FAILED_TO_THINK "invalid schema"',
      }
    );
  });

  it("reads a fatal sub code from the status payload", () => {
    assert.deepEqual(
      meetingAgentLog({
        data: {
          bot: { id: "bot-2" },
          data: { code: "fatal", sub_code: "bot_errored" },
        },
        event: "bot.fatal",
      }),
      {
        botId: "bot-2",
        event: "bot.fatal",
        level: "error",
        message: "bot_errored",
      }
    );
  });

  it("ignores transcript deliveries", () => {
    assert.equal(
      meetingAgentLog({
        data: { bot: { id: "bot-3" }, data: { words: [] } },
        event: "transcript.data",
      }),
      null
    );
  });
});
