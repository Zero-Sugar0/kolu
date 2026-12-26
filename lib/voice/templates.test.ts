import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agentInputSchema } from "@/lib/voice/schemas";
import {
  AGENT_TEMPLATES,
  templateById,
  templateDraft,
} from "@/lib/voice/templates";

describe("agent templates", () => {
  it("ships distinct starting points for common business lines", () => {
    assert.ok(AGENT_TEMPLATES.length >= 16);
    const ids = new Set(AGENT_TEMPLATES.map((template) => template.id));
    assert.equal(ids.size, AGENT_TEMPLATES.length);
    assert.equal(templateById("legal-intake")?.name, "Legal intake");
    assert.equal(templateById("after-hours-desk")?.name, "After-hours desk");
  });

  it("gives every template a draft the agent form accepts", () => {
    for (const template of AGENT_TEMPLATES) {
      const parsed = agentInputSchema.safeParse({
        ...templateDraft(template),
        businessName: "Test business",
      });
      assert.ok(
        parsed.success,
        `${template.id}: ${JSON.stringify(parsed.error?.issues)}`
      );
    }
  });

  it("leaves the transfer number blank for the business to fill in", () => {
    for (const template of AGENT_TEMPLATES) {
      assert.equal(templateDraft(template).transferNumber, "");
    }
  });

  it("looks templates up by id", () => {
    assert.equal(templateById("dental-office")?.name, "Dental office");
    assert.equal(templateById("missing"), undefined);
  });
});
