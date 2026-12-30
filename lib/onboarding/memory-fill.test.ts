import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_MEMORY_FILES } from "@/lib/business/memory-defaults";
import {
  offeringsFromNotes,
  renderOnboardingMemoryFiles,
  shouldWriteOnboardingMemoryFile,
} from "@/lib/onboarding/memory-fill";
import { EMPTY_BUSINESS } from "@/lib/voice/business";

const facts = {
  ...EMPTY_BUSINESS,
  description: "Neighbourhood bicycle repair",
  domain: "example.com",
  hours: "mon 09:00-17:00",
  industry: "Bicycle repair",
  name: "Ada Cycles",
};

describe("onboarding memory fill", () => {
  it("summarizes the business and points hours at the knowledge base", () => {
    const files = renderOnboardingMemoryFiles({
      facts,
      notes: "We sell weekend rentals and puncture repairs.",
      ownerName: "Ada",
      style: { avoid: "same-day refund", languages: "English", tone: "direct" },
      timeZone: "Africa/Accra",
    });
    assert.match(files.profile ?? "", /Owner: Ada/);
    assert.match(files.business ?? "", /Ada Cycles/);
    assert.match(files.business ?? "", /knowledge base/);
    assert.doesNotMatch(files.business ?? "", /mon 09:00-17:00/);
    assert.match(files.business ?? "", /weekend rentals/);
    assert.match(files["brand-voice"] ?? "", /Never say or promise/);
    assert.match(files.profile ?? "", /yed:onboarding/);
  });

  it("reads offerings from notes only when a line is clear", () => {
    assert.equal(offeringsFromNotes("Thanks for signing up."), "");
    assert.match(
      offeringsFromNotes("We offer same-day puncture repair."),
      /puncture repair/
    );
  });

  it("fills a seeded default and refuses an owner or agent edit", () => {
    const seeded = DEFAULT_MEMORY_FILES.find((file) => file.name === "profile");
    assert.ok(seeded);
    const next = "# Profile\n\n- Owner: Ada\n";
    assert.equal(
      shouldWriteOnboardingMemoryFile({
        content: seeded.content,
        mode: "backfill",
        name: "profile",
        next,
      }),
      true
    );
    assert.equal(
      shouldWriteOnboardingMemoryFile({
        content: "# Profile\n\nAda runs the shop on Tuesdays.",
        mode: "save",
        name: "profile",
        next,
        previousOnboardingContent: "<!-- yed:onboarding -->\n# Profile\n",
      }),
      false
    );
  });

  it("lets a later onboarding save refresh a file onboarding wrote", () => {
    const previous = "<!-- yed:onboarding -->\n# Profile\n\n- Owner: Ada\n";
    assert.equal(
      shouldWriteOnboardingMemoryFile({
        content: previous,
        mode: "save",
        name: "profile",
        next: "<!-- yed:onboarding -->\n# Profile\n\n- Owner: Ada Lovelace\n",
        previousOnboardingContent: previous,
      }),
      true
    );
    assert.equal(
      shouldWriteOnboardingMemoryFile({
        content: previous,
        mode: "backfill",
        name: "profile",
        next: previous,
      }),
      false
    );
  });
});
