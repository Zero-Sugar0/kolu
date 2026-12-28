import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isTemplateAccentId,
  isTemplateIconId,
} from "@/lib/agents/template-style";
import { agentInputSchema } from "@/lib/voice/schemas";
import {
  AGENT_TEMPLATES,
  templateById,
  templateDraft,
} from "@/lib/voice/templates";

const EXISTING_IDS = [
  "customer-support",
  "dental-office",
  "ecommerce-store",
  "restaurant",
  "real-estate",
  "home-services",
  "appointment-reminder",
  "salon-spa",
  "legal-intake",
  "hotel-front-desk",
  "auto-repair",
  "veterinary-clinic",
  "insurance-agency",
  "property-management",
  "wholesale-orders",
  "after-hours-desk",
] as const;

const NEW_IDS = [
  "inbound-receptionist",
  "sales-qualification",
  "invoice-follow-up",
  "vendor-order-status",
  "client-check-in",
] as const;

// The call prompt clips owner-written fields at this length.
const PROMPT_FIELD_LIMIT = 1350;

describe("agent templates", () => {
  it("ships distinct starting points for common business lines", () => {
    assert.ok(AGENT_TEMPLATES.length >= 21);
    const ids = AGENT_TEMPLATES.map((template) => template.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of [...EXISTING_IDS, ...NEW_IDS]) {
      assert.ok(templateById(id), `missing template ${id}`);
    }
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

  it("gives every template crafted prompt fields, an icon, and an accent", () => {
    for (const template of AGENT_TEMPLATES) {
      assert.ok(template.name.trim());
      assert.ok(template.summary.trim().length >= 20);
      assert.ok(template.greeting.trim().length >= 20);
      assert.ok(template.mayDo.trim().length >= 80);
      assert.ok(template.mayNotDo.trim().length >= 40);
      assert.ok(template.greeting.length <= 500, template.id);
      assert.ok(template.mayDo.length <= PROMPT_FIELD_LIMIT, template.id);
      assert.ok(template.mayNotDo.length <= PROMPT_FIELD_LIMIT, template.id);
      assert.ok(isTemplateIconId(template.icon), template.id);
      assert.ok(isTemplateAccentId(template.accent), template.id);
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

  it("uses {{business_name}} instead of a spoken placeholder", () => {
    for (const template of AGENT_TEMPLATES) {
      assert.match(template.greeting, /\{\{business_name\}\}/);
      assert.doesNotMatch(template.greeting, /\[[^\]]+name\]/i);
    }
  });
});
