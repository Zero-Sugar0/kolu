import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type AgentFields, buildCallConfig } from "./prompt";

const agent: AgentFields = {
  businessDescription: "We repair bicycles in Accra.",
  greeting: "",
  mayDo: "",
  mayNotDo: "",
  name: "Ama",
  thinkModel: "claude-haiku-4-5",
  thinkProvider: "anthropic",
  transferNumber: "+233200000000",
  voice: "aura-2-athena-en",
};
const now = new Date("2026-12-05T10:00:00.000Z");

describe("buildCallConfig", () => {
  it("sets the voice, the brain and the listener", () => {
    const config = buildCallConfig(agent, {
      callerNumber: "+233555000111",
      now,
    });
    assert.deepEqual(config.speak, {
      provider: { model: "aura-2-athena-en", type: "deepgram" },
    });
    assert.deepEqual(config.think.provider, {
      model: "claude-haiku-4-5",
      type: "anthropic",
    });
    assert.equal(
      config.listen.provider &&
        (config.listen.provider as { model: string }).model,
      "flux-general-en"
    );
    assert.equal(config.transferNumber, "+233200000000");
  });

  it("puts the caller, the time and the business into the prompt", () => {
    const config = buildCallConfig(agent, {
      callerNumber: "+233555000111",
      now,
    });
    assert.match(config.think.prompt, /You are Ama/);
    assert.match(config.think.prompt, /We repair bicycles in Accra/);
    assert.match(config.think.prompt, /\+233555000111/);
    assert.match(config.think.prompt, /2026-12-05T10:00:00.000Z/);
    assert.match(config.think.prompt, /take_message/);
  });

  it("falls back to safe defaults when the agent has none", () => {
    const config = buildCallConfig(
      { ...agent, thinkModel: "unknown", thinkProvider: "nope", voice: "" },
      { callerNumber: "", now }
    );
    assert.equal(config.think.provider.type, "anthropic");
    assert.equal(
      config.speak.provider &&
        (config.speak.provider as { model: string }).model,
      "aura-2-athena-en"
    );
    assert.match(config.greeting, /thanks for calling/);
    assert.match(config.think.prompt, /Caller's number: unknown/);
  });

  it("drops a transfer number when the owner cleared it", () => {
    const config = buildCallConfig(
      { ...agent, transferNumber: null },
      { callerNumber: "", now }
    );
    assert.equal(config.transferNumber, null);
  });
});
