import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  agentSampleText,
  buildAgentSampleRequest,
  SAMPLE_MAX_CHARS,
  SAMPLES_PER_MINUTE,
  takeSampleSlot,
} from "@/lib/voice/agent-sample";
import { DEFAULT_VOICE, VOICE_OPTIONS } from "@/lib/voice/options";
import { FALLBACK_GREETING } from "@/lib/voice/prompt";

describe("agentSampleText", () => {
  it("speaks the agent's own greeting, trimmed", () => {
    assert.equal(
      agentSampleText("  Hello, Dental office here.  "),
      "Hello, Dental office here."
    );
  });

  it("speaks the standard greeting when the agent has none", () => {
    assert.equal(agentSampleText(""), FALLBACK_GREETING);
    assert.equal(agentSampleText("   "), FALLBACK_GREETING);
  });

  it("cuts a long greeting to the length a call uses", () => {
    const long = "a".repeat(SAMPLE_MAX_CHARS + 50);
    assert.equal(agentSampleText(long).length, SAMPLE_MAX_CHARS);
  });
});

describe("buildAgentSampleRequest", () => {
  it("asks Deepgram to speak the greeting in the agent's voice", () => {
    const voice = VOICE_OPTIONS[0]?.id ?? DEFAULT_VOICE;
    const request = buildAgentSampleRequest({ greeting: "Hi there.", voice });
    const url = new URL(request.url);
    assert.equal(url.pathname, "/v2/speak");
    assert.equal(url.searchParams.get("model"), voice);
    assert.equal(url.searchParams.get("encoding"), "mp3");
    assert.deepEqual(JSON.parse(request.body), { text: "Hi there." });
  });

  it("uses the default voice for an agent saved with an old voice, as calls do", () => {
    const request = buildAgentSampleRequest({
      greeting: "Hi.",
      voice: "aura-2-old-voice",
    });
    assert.equal(new URL(request.url).searchParams.get("model"), DEFAULT_VOICE);
  });
});

describe("takeSampleSlot", () => {
  it("allows a burst up to the limit, then refuses until a minute has passed", () => {
    const log = new Map<string, number[]>();
    const start = 1_000_000;
    for (let i = 0; i < SAMPLES_PER_MINUTE; i += 1) {
      assert.equal(takeSampleSlot("owner-a", start, log), true);
    }
    assert.equal(takeSampleSlot("owner-a", start + 1, log), false);
    assert.equal(takeSampleSlot("owner-a", start + 60_001, log), true);
  });

  it("counts each owner separately", () => {
    const log = new Map<string, number[]>();
    for (let i = 0; i < SAMPLES_PER_MINUTE; i += 1) {
      takeSampleSlot("owner-a", 0, log);
    }
    assert.equal(takeSampleSlot("owner-b", 0, log), true);
  });
});
