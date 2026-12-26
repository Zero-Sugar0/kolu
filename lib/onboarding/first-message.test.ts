import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildFirstMessage } from "./first-message";

describe("buildFirstMessage", () => {
  it("lists connected apps and the website when both are given", () => {
    const text = buildFirstMessage({
      apps: ["Gmail", "Slack"],
      domain: "pedalworks.com",
    });
    assert.match(
      text,
      /Check recent activity in my connected apps: Gmail, Slack\./
    );
    assert.match(text, /https:\/\/pedalworks\.com/);
    assert.match(text, /homepage, the About page and the Pricing page/);
  });

  it("skips apps and the website when none were given", () => {
    const text = buildFirstMessage({ apps: [], domain: "  " });
    assert.match(text, /not connected any apps yet/);
    assert.match(text, /skip the website step/);
    assert.doesNotMatch(text, /https:\/\//);
  });

  it("caps the app list and counts the rest", () => {
    const apps = Array.from({ length: 14 }, (_, i) => `App ${i + 1}`);
    const text = buildFirstMessage({ apps, domain: "" });
    assert.match(text, /App 12 and 2 more\./);
    assert.doesNotMatch(text, /App 13/);
  });

  it("asks for 3 to 7 saved facts and at most 5 questions", () => {
    const text = buildFirstMessage({ apps: [], domain: "" });
    assert.match(text, /3 to 7 facts/);
    assert.match(text, /up to 5 questions/);
  });

  it("stays within the 8000-character prompt limit", () => {
    const apps = Array.from({ length: 200 }, (_, i) => `Long app name ${i}`);
    const text = buildFirstMessage({ apps, domain: "example.com" });
    assert.ok(text.length < 8000);
  });

  it("asks for the missing required facts through the questionnaire", () => {
    const text = buildFirstMessage({
      apps: [],
      domain: "",
      missing: ["Currency", "Working hours"],
    });
    assert.match(
      text,
      /Use askQuestionnaire to ask me, in one questionnaire, the required facts still missing: Currency, Working hours/
    );
  });

  it("keeps the plain questions when nothing is missing", () => {
    const text = buildFirstMessage({ apps: [], domain: "", missing: [] });
    assert.match(text, /Then ask me up to 5 questions/);
    assert.doesNotMatch(text, /askQuestionnaire/);
  });
});
