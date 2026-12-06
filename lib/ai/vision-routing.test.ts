import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chooseModelForImages } from "@/lib/ai/vision-routing";

const candidates = ["nvidia/text", "deepseek/vision", "openai/other"];
const capabilities = {
  "deepseek/vision": { vision: true },
  "nvidia/text": { vision: false },
  "openai/other": { vision: false },
};

describe("chooseModelForImages", () => {
  it("keeps the default model when there are no images", () => {
    assert.deepEqual(
      chooseModelForImages({
        candidateIds: candidates,
        capabilities,
        defaultModelId: "nvidia/text",
        hasImages: false,
      }),
      { canSeeImages: false, modelId: "nvidia/text" }
    );
  });

  it("keeps the default when it can see images", () => {
    const caps = { ...capabilities, "nvidia/text": { vision: true } };
    assert.deepEqual(
      chooseModelForImages({
        candidateIds: candidates,
        capabilities: caps,
        defaultModelId: "nvidia/text",
        hasImages: true,
      }),
      { canSeeImages: true, modelId: "nvidia/text" }
    );
  });

  it("switches to a vision model when the default cannot see images", () => {
    assert.deepEqual(
      chooseModelForImages({
        candidateIds: candidates,
        capabilities,
        defaultModelId: "nvidia/text",
        hasImages: true,
      }),
      { canSeeImages: true, modelId: "deepseek/vision" }
    );
  });

  it("answers without images when no model in the list can see them", () => {
    assert.deepEqual(
      chooseModelForImages({
        candidateIds: ["nvidia/text"],
        capabilities,
        defaultModelId: "nvidia/text",
        hasImages: true,
      }),
      { canSeeImages: false, modelId: "nvidia/text" }
    );
  });
});
