import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CallToolDefinition } from "@/lib/voice/call-tool-schema";
import type { CallConfig } from "@/lib/voice/prompt";
import {
  buildTalkSettings,
  floatToInt16,
  int16ToFloat,
  parseTalkEvent,
  TALK_SAMPLE_RATE,
} from "@/lib/voice/talk";

const config: CallConfig = {
  functions: [],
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

const tools: CallToolDefinition[] = [
  {
    description: "Take a message for the team.",
    name: "take_message",
    parameters: { properties: {}, type: "object" },
  },
];

describe("buildTalkSettings", () => {
  it("gives the agent its tools under agent.think.functions", () => {
    const settings = buildTalkSettings(config, tools);
    assert.deepEqual(settings.agent.think.functions, tools);
  });

  it("never puts functions at the top of the agent, which the API does not accept", () => {
    const settings = buildTalkSettings(config, tools);
    assert.equal("functions" in settings.agent, false);
  });

  it("drops the call-only transfer number", () => {
    const settings = buildTalkSettings(config, tools);
    assert.equal("transferNumber" in settings.agent, false);
  });

  it("keeps the agent's own greeting, speech, brain and Think Live", () => {
    const settings = buildTalkSettings(config, tools);
    assert.equal(settings.agent.greeting, config.greeting);
    assert.deepEqual(settings.agent.speak, config.speak);
    assert.equal(settings.agent.think.prompt, config.think.prompt);
    assert.deepEqual(settings.agent.think.provider, config.think.provider);
    assert.deepEqual(settings.agent.think_live, config.thinkLive);
  });

  it("uses 16 kHz linear audio both ways", () => {
    const settings = buildTalkSettings(config, tools);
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

  it("reads a tool request from the agent, for the client-side tools only", () => {
    const event = parseTalkEvent(
      JSON.stringify({
        functions: [
          {
            arguments: '{"name":"Ann"}',
            client_side: true,
            id: "fn-1",
            name: "take_message",
          },
          {
            arguments: "{}",
            client_side: false,
            id: "fn-2",
            name: "server_only",
          },
        ],
        type: "FunctionCallRequest",
      })
    );
    assert.deepEqual(event, {
      calls: [
        { arguments: '{"name":"Ann"}', id: "fn-1", name: "take_message" },
      ],
      kind: "functionCall",
    });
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
