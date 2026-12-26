import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatLanguageList,
  ONBOARDING_LANGUAGES,
  parseLanguageList,
} from "./languages";

describe("onboarding languages", () => {
  it("offers a curated list of about two dozen languages", () => {
    assert.ok(ONBOARDING_LANGUAGES.length >= 20);
    assert.ok(ONBOARDING_LANGUAGES.length <= 25);
    assert.equal(
      new Set(ONBOARDING_LANGUAGES).size,
      ONBOARDING_LANGUAGES.length
    );
    assert.ok(ONBOARDING_LANGUAGES.includes("English"));
    assert.ok(ONBOARDING_LANGUAGES.includes("Twi"));
  });

  it("formats one, two, and several languages", () => {
    assert.equal(formatLanguageList([]), "");
    assert.equal(formatLanguageList(["English"]), "English");
    assert.equal(formatLanguageList(["English", "Twi"]), "English and Twi");
    assert.equal(
      formatLanguageList(["English", "Spanish", "Twi"]),
      "English, Spanish, and Twi"
    );
  });

  it("reads a saved language string back into the list", () => {
    assert.deepEqual(parseLanguageList("English and Twi"), ["English", "Twi"]);
    assert.deepEqual(parseLanguageList("English, Spanish, and Twi"), [
      "English",
      "Spanish",
      "Twi",
    ]);
    assert.deepEqual(parseLanguageList(""), []);
  });
});
