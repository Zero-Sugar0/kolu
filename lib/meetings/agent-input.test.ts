import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isTemplateAccentId,
  isTemplateIconId,
} from "@/lib/agents/template-style";
import {
  MEETING_AGENT_TEMPLATES,
  meetingAgentInputSchema,
  meetingAgentTemplate,
} from "@/lib/meetings/agent-input";
import { MEETING_MODELS, MEETING_VOICES } from "@/lib/meetings/options";

const EXISTING_IDS = [
  "support",
  "onboarding",
  "follow-up",
  "sales-discovery",
  "client-kickoff",
  "hiring-debrief",
  "ops-standup",
] as const;

const NEW_IDS = [
  "chief-of-staff",
  "account-review",
  "vendor-negotiator",
  "renewal-retention",
  "product-discovery",
  "investor-scribe",
] as const;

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
});

describe("meeting agent templates", () => {
  it("keeps existing ids and adds the business library", () => {
    assert.ok(MEETING_AGENT_TEMPLATES.length >= 13);
    const ids = MEETING_AGENT_TEMPLATES.map((template) => template.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of [...EXISTING_IDS, ...NEW_IDS]) {
      assert.ok(meetingAgentTemplate(id), `missing template ${id}`);
    }
  });

  it("gives every template crafted prompt fields, an icon, and an accent", () => {
    for (const template of MEETING_AGENT_TEMPLATES) {
      assert.ok(template.name.trim());
      assert.ok(template.summary.trim().length >= 20);
      assert.ok(template.role.trim().length >= 40);
      assert.ok(template.audience.trim().length >= 20);
      assert.ok(template.tone.trim().length >= 20);
      assert.ok(template.greeting.trim().length >= 20);
      assert.ok(template.mayDo.trim().length >= 80);
      assert.ok(template.mayNotDo.trim().length >= 40);
      assert.ok(template.escalation.trim().length >= 20);
      assert.ok(template.background.trim().length >= 80);
      assert.ok(isTemplateIconId(template.icon), template.id);
      assert.ok(isTemplateAccentId(template.accent), template.id);
      const parsed = meetingAgentInputSchema.safeParse({
        ...base,
        audience: template.audience,
        background: template.background,
        escalation: template.escalation,
        greeting: template.greeting,
        mayDo: template.mayDo,
        mayNotDo: template.mayNotDo,
        name: template.name,
        role: template.role,
        tone: template.tone,
      });
      assert.ok(
        parsed.success,
        `${template.id}: ${JSON.stringify(parsed.error?.issues)}`
      );
      assert.match(template.greeting, /\{\{business_name\}\}/);
      assert.doesNotMatch(template.greeting, /\[[^\]]+name\]/i);
    }
  });
});
