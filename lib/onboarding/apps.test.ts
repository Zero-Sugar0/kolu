import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ONBOARDING_APP_SECTIONS,
  ONBOARDING_APP_SLUGS,
} from "@/lib/onboarding/apps";

describe("the onboarding app list", () => {
  it("has no app offered twice", () => {
    const slugs = ONBOARDING_APP_SECTIONS.flatMap((section) =>
      section.apps.map((app) => app.slug)
    );
    assert.equal(new Set(slugs).size, slugs.length);
  });

  it("offers up to eight apps in each section, each with a name", () => {
    for (const section of ONBOARDING_APP_SECTIONS) {
      assert.ok(
        section.apps.length >= 1 && section.apps.length <= 8,
        section.title
      );
      for (const app of section.apps) {
        assert.ok(
          app.name.trim().length > 0 && app.slug.trim().length > 0,
          section.title
        );
      }
    }
  });

  it("gives the server the same slugs the dialog offers", () => {
    const fromSections = ONBOARDING_APP_SECTIONS.flatMap((section) =>
      section.apps.map((app) => app.slug)
    );
    assert.deepEqual(ONBOARDING_APP_SLUGS, [...new Set(fromSections)]);
  });
});
