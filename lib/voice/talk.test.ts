import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CallConfig } from "@/lib/voice/prompt";
import {
  buildTalkSettings,
  floatToInt16,
  int16ToFloat,
  parseTalkEvent,
  TALK_SAMPLE_RATE,
} from "@/lib/voice/talk";

const config: CallConfig = {
  functions: [
    {
      description: "Books things",
      name: "book",
      parameters: {},
      url: "https://x",
    } as never,
  ],
  greeting: "Hello, Dental office here.",
  listen: { provider: { model: "flux-general-en" } },
  speak: { provider: { model: "flux-alexis-en" } },
  think: {
    prompt: "You answer the phone.",
    provider: { model: "claude-haiku-5-5" },
  },
  thinkLive: {},
  transferNumber: "+15550000000",
};

describe("buildTalkSettings", () => {
  it("never gives the talk test any tools: no functions anywhere in the message", () => {
    const settings = buildTalkSettings(config);
    assert.equal("functions" in settings.agent, false);
    assert.equal("functions" in settings.agent.think, false);
    assert.doesNotMatch(JSON.stringify(settings), /"functions"/);
  });

  it("uses the API's field names: think_live, not thinkLive", () => {
    const settings = buildTalkSettings(config);
    assert.equal("thinkLive" in settings.agent, false);
    assert.deepEqual(settings.agent.think_live, config.thinkLive);
  });

  it("drops the call-only transfer number", () => {
    const settings = buildTalkSettings(config);
    assert.equal("transferNumber" in settings.agent, false);
  });

  it("keeps the agent's own greeting, speech and brain", () => {
    const settings = buildTalkSettings(config);
    assert.equal(settings.agent.greeting, config.greeting);
    assert.deepEqual(settings.agent.speak, config.speak);
    assert.equal(settings.agent.think.prompt, config.think.prompt);
    assert.deepEqual(settings.agent.think.provider, config.think.provider);
  });

  it("uses 16 kHz linear audio both ways", () => {
    const settings = buildTalkSettings(config);
    assert.equal(settings.type, "Settings");
    assert.deepEqual(settings.audio.input, {
      encoding: "linear16",
      sample_rate: TALK_SAMPLE_RATE,
    });
    assert.deepEqual(settings.audio.output, {
      encoding: "linear16",
      sample_rate: TALK_SAMPLE_RATE,
    });
  });
});

describe("audio conversion", () => {
  it("maps full-scale samples to the 16-bit range and clamps beyond it", () => {
    assert.deepEqual(
      Array.from(floatToInt16(new Float32Array([0, 1, -1, 2, -2]))),
      [0, 32_767, -32_768, 32_767, -32_768]
    );
  });

  it("round-trips a waveform closely", () => {
    const original = new Float32Array([0, 0.5, -0.5, 0.25, -0.25]);
    const back = int16ToFloat(floatToInt16(original));
    original.forEach((value, i) => {
      assert.ok(Math.abs(value - (back[i] ?? 0)) < 0.001, `sample ${i}`);
    });
  });
});

describe("parseTalkEvent", () => {
  it("reads what the owner and the agent said", () => {
    assert.deepEqual(
      parseTalkEvent(
        JSON.stringify({
          content: " Hi ",
          role: "user",
          type: "ConversationText",
        })
      ),
      {
        kind: "transcript",
        role: "user",
        text: "Hi",
      }
    );
    assert.deepEqual(
      parseTalkEvent(
        JSON.stringify({
          content: "Hello.",
          role: "assistant",
          type: "ConversationText",
        })
      ),
      {
        kind: "transcript",
        role: "assistant",
        text: "Hello.",
      }
    );
  });

  it("treats the owner starting to speak as an interruption", () => {
    assert.deepEqual(
      parseTalkEvent(JSON.stringify({ type: "UserStartedSpeaking" })),
      { kind: "interrupt" }
    );
  });

  it("shows an error from the agent", () => {
    assert.deepEqual(
      parseTalkEvent(
        JSON.stringify({ description: "Model refused", type: "Error" })
      ),
      {
        kind: "error",
        message: "Model refused",
      }
    );
  });

  it("ignores routine and unknown messages", () => {
    assert.equal(parseTalkEvent(JSON.stringify({ type: "Welcome" })), null);
    assert.equal(
      parseTalkEvent(
        JSON.stringify({
          content: "  ",
          role: "user",
          type: "ConversationText",
        })
      ),
      null
    );
    assert.equal(parseTalkEvent("not json"), null);
  });
});
