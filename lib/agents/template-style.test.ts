import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isTemplateAccentId,
  isTemplateIconId,
  TEMPLATE_ACCENT_IDS,
  TEMPLATE_ICON_IDS,
} from "@/lib/agents/template-style";

describe("template style keys", () => {
  it("accepts every published accent and icon", () => {
    for (const accent of TEMPLATE_ACCENT_IDS) {
      assert.equal(isTemplateAccentId(accent), true);
    }
    for (const icon of TEMPLATE_ICON_IDS) {
      assert.equal(isTemplateIconId(icon), true);
    }
  });

  it("rejects unknown keys", () => {
    assert.equal(isTemplateAccentId("neon"), false);
    assert.equal(isTemplateIconId("sparkles"), false);
  });
});
