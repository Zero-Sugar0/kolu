import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VOICE_OPTIONS } from "@/lib/voice/options";
import {
  DEEPGRAM_SPEAK_URL,
  deepgramPreviewRequest,
  PREVIEW_TEXT,
  previewPathname,
} from "@/lib/voice/preview-request";

describe("deepgramPreviewRequest", () => {
  it("calls the Flux endpoint, not the Aura one, with the voice as the model", () => {
    const { url } = deepgramPreviewRequest("flux-alexis-en");
    assert.ok(url.startsWith(`${DEEPGRAM_SPEAK_URL}?`));
    assert.equal(new URL(url).pathname, "/v2/speak");
    assert.equal(new URL(url).searchParams.get("model"), "flux-alexis-en");
    assert.equal(new URL(url).searchParams.get("encoding"), "mp3");
  });

  it("sends the fixed sample sentence as JSON", () => {
    assert.deepEqual(JSON.parse(deepgramPreviewRequest("flux-kit-en").body), {
      text: PREVIEW_TEXT,
    });
  });
});

describe("voice options", () => {
  it("gives every voice a Flux model string, so each one can be previewed", () => {
    for (const voice of VOICE_OPTIONS) {
      assert.match(
        voice.id,
        /^flux-[a-z]+-en$/,
        `${voice.id} is not a Flux voice`
      );
    }
  });

  it("gives every voice structured details for the picker", () => {
    for (const voice of VOICE_OPTIONS) {
      assert.ok(voice.accent && voice.age && voice.gender, voice.id);
    }
  });
});

describe("previewPathname", () => {
  it("stores one file per voice in its own folder", () => {
    assert.equal(
      previewPathname("flux-elise-en"),
      "voice-previews/flux-elise-en.mp3"
    );
  });
});
