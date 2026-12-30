import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SHARED_AGENT_DOCTRINE } from "@/lib/ai/doctrine";
import { regularPrompt, systemPrompt } from "@/lib/ai/prompts";
import { skillInstructions } from "@/lib/skills/catalog";

const hints = {
  city: "Accra",
  country: "GH",
  latitude: 5.6,
  longitude: -0.2,
} as never;

describe("prompt cache layout", () => {
  it("keeps static instructions before geo and current time", () => {
    const prompt = systemPrompt({
      currentTime: "Now: Saturday (owner's time zone Africa/Accra)",
      hasAppsTools: true,
      memoryFiles: [{ description: "Owner prefs", name: "profile" }],
      requestHints: hints,
      supportsTools: true,
    });
    const doctrine = prompt.indexOf("How much you act on your own");
    const skills = prompt.indexOf("Always-on skill: yed-core");
    const files = prompt.indexOf("Your memory files persist");
    const geo = prompt.indexOf("About the origin of user's request");
    const time = prompt.indexOf("Now: Saturday");
    assert.ok(doctrine >= 0 && doctrine < geo);
    assert.ok(skills >= 0 && skills < geo);
    assert.ok(files > skills);
    assert.ok(geo > files);
    assert.ok(time > geo);
  });

  it("injects the memory policy once", () => {
    const prompt = systemPrompt({
      agentContext: "Memory policy. Three stores",
      currentTime: "Now: Saturday (owner's time zone Africa/Accra)",
      hasAppsTools: true,
      memoryFiles: [{ description: "Owner prefs", name: "profile" }],
      requestHints: hints,
      supportsTools: true,
    });
    assert.equal(prompt.split("Memory policy. Three stores").length - 1, 1);
  });
});

describe("autonomy doctrine", () => {
  it("uses one hierarchy in the chat prompt and the always-on skill", () => {
    assert.match(regularPrompt, /Ask first: spending money/);
    assert.match(SHARED_AGENT_DOCTRINE, /Act and report/);
    assert.match(skillInstructions(), /Follow the three autonomy tiers/);
    assert.doesNotMatch(
      skillInstructions(),
      /Ask before any action that sends a message or changes data in a connected app/
    );
    assert.match(regularPrompt, /Never stop at a partial result/);
    assert.match(regularPrompt, /Hitting a cap is not completion/);
  });
});
