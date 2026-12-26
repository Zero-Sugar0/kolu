import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MEETING_AGENT_TEMPLATES,
  meetingAgentInputSchema,
} from "@/lib/meetings/agent-input";
import { MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";

const base = {
  aiModel: MEETING_MODELS[0].id,
  name: "Support agent",
  voiceModel: MEETING_VOICES[0].id,
};

describe("meetingAgentInputSchema", () => {
  it("accepts a named agent with a supported brain and voice", () => {
    const parsed = meetingAgentInputSchema.safeParse(base);
    assert.equal(parsed.success, true);
  });

  it("rejects an unknown brain, voice, or an empty name", () => {
    assert.equal(
      meetingAgentInputSchema.safeParse({ ...base, aiModel: "nope" }).success,
      false
    );
    assert.equal(
      meetingAgentInputSchema.safeParse({ ...base, voiceModel: "nope" })
        .success,
      false
    );
    assert.equal(
      meetingAgentInputSchema.safeParse({ ...base, name: "   " }).success,
      false
    );
  });

  it("rejects app slugs that are not plain identifiers", () => {
    const parsed = meetingAgentInputSchema.safeParse({
      ...base,
      apps: [{ name: "Gmail", slug: "gmail; drop" }],
    });
    assert.equal(parsed.success, false);
  });

  it("gives every template a name and rules", () => {
    assert.ok(MEETING_AGENT_TEMPLATES.length >= 7);
    const ids = new Set(MEETING_AGENT_TEMPLATES.map((template) => template.id));
    assert.equal(ids.size, MEETING_AGENT_TEMPLATES.length);
    for (const template of MEETING_AGENT_TEMPLATES) {
      assert.ok(template.name && template.mayDo && template.mayNotDo);
    }
  });
});
