import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AUTOPILOT_KINDS,
  buildWatchPrompt,
  isWatchKind,
} from "@/lib/autopilot/kinds";

describe("autopilot kinds", () => {
  it("has lead generation and the three watches", () => {
    assert.deepEqual(
      [...AUTOPILOT_KINDS],
      ["leads", "competitor", "seo", "hiring"]
    );
    assert.equal(isWatchKind("leads"), false);
    assert.equal(isWatchKind("seo"), true);
  });

  it("gives each watch its steps, the report it writes, and the sources in order", () => {
    for (const kind of ["competitor", "seo", "hiring"] as const) {
      const prompt = buildWatchPrompt(kind, {
        goal: "Watch the market",
        profile: {},
        today: "2026-12-21",
      });
      assert.match(prompt, /Steps:/);
      assert.match(prompt, /Report:/);
      assert.match(prompt, /Reach and Forge/);
    }
  });
});
