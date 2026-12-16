import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GREETING_MAX_CHARS,
  greetingPathname,
  greetingSpeakRequest,
  greetingText,
} from "@/lib/voice/greeting-preview";
import { PREVIEW_TEXT } from "@/lib/voice/preview-request";

describe("greetingText", () => {
  it("speaks the agent's own greeting, with spaces tidied", () => {
    assert.equal(
      greetingText("  Thanks for   calling\nRiverton. "),
      "Thanks for calling Riverton."
    );
  });

  it("falls back to the sample sentence when there is no greeting", () => {
    assert.equal(greetingText("   "), PREVIEW_TEXT);
  });

  it("caps a long greeting, so one play never costs much", () => {
    const long = "word ".repeat(200);
    const text = greetingText(long);
    assert.ok(text.length <= GREETING_MAX_CHARS);
    assert.ok(text.endsWith("…"));
  });
});

describe("greetingPathname", () => {
  it("is the same for the same voice and text, and different for another voice", () => {
    assert.equal(
      greetingPathname("flux-alexis-en", "Hi"),
      greetingPathname("flux-alexis-en", "Hi")
    );
    assert.notEqual(
      greetingPathname("flux-alexis-en", "Hi"),
      greetingPathname("flux-other-en", "Hi")
    );
  });
});

describe("greetingSpeakRequest", () => {
  it("asks Deepgram for mp3 in the chosen voice", () => {
    const request = greetingSpeakRequest("flux-alexis-en", "Hello");
    assert.match(request.url, /model=flux-alexis-en/);
    assert.match(request.url, /encoding=mp3/);
    assert.equal(JSON.parse(request.body).text, "Hello");
  });
});
