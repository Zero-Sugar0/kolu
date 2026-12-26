import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ONBOARDING_APP_SECTIONS,
  ONBOARDING_APP_SLUGS,
} from "@/lib/onboarding/apps";
import { COMPOSIO_TOOLKIT_NAMES } from "@/lib/recipes/composio-toolkits";

const KNOWN_NAMES = new Set(
  COMPOSIO_TOOLKIT_NAMES.map((name) => name.toLowerCase())
);

describe("the onboarding app list", () => {
  it("has no app offered twice", () => {
    const slugs = ONBOARDING_APP_SECTIONS.flatMap((section) =>
      section.apps.map((app) => app.slug)
    );
    assert.equal(new Set(slugs).size, slugs.length);
  });

  it("offers up to twelve apps in each section, each with a name", () => {
    for (const section of ONBOARDING_APP_SECTIONS) {
      assert.ok(
        section.apps.length >= 8 && section.apps.length <= 12,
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

  it("keeps the original apps and adds more from the recipe catalog", () => {
    const slugs = new Set(ONBOARDING_APP_SLUGS);
    for (const slug of [
      "linkedin",
      "gmail",
      "notion",
      "stripe",
      "youtube",
      "calendly",
      "googledrive",
      "shopify",
    ]) {
      assert.ok(slugs.has(slug), slug);
    }
  });

  it("uses toolkit names from the Composio catalog", () => {
    for (const section of ONBOARDING_APP_SECTIONS) {
      for (const app of section.apps) {
        if (app.slug === "twitter") {
          assert.equal(app.name, "X");
          continue;
        }
        assert.ok(KNOWN_NAMES.has(app.name.toLowerCase()), app.name);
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
