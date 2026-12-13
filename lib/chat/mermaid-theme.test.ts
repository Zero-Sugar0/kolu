import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampZoom,
  DARK_PALETTE,
  LIGHT_PALETTE,
  mermaidConfig,
  ZOOM_MAX,
  ZOOM_MIN,
} from "@/lib/chat/mermaid-theme";

describe("mermaidConfig", () => {
  it("keeps diagrams at their natural size and uses the palette for the theme", () => {
    const light = mermaidConfig(false);
    const dark = mermaidConfig(true);
    assert.equal(light.flowchart.useMaxWidth, false);
    assert.equal(light.themeVariables.primaryTextColor, LIGHT_PALETTE.text);
    assert.equal(dark.themeVariables.primaryTextColor, DARK_PALETTE.text);
    assert.equal(light.securityLevel, "strict");
  });
});

describe("clampZoom", () => {
  it("keeps zoom between the limits, in clean steps", () => {
    assert.equal(clampZoom(10), ZOOM_MAX);
    assert.equal(clampZoom(0.1), ZOOM_MIN);
    assert.equal(clampZoom(1.2345), 1.23);
  });
});
