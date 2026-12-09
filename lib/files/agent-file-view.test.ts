import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agentFileName, isImageFile } from "@/lib/files/agent-file-view";

describe("agent file view", () => {
  it("uses the filename when there is one", () => {
    assert.equal(
      agentFileName("https://x.test/a/abc.png", "chart.png"),
      "chart.png"
    );
  });

  it("falls back to the last part of the URL", () => {
    assert.equal(
      agentFileName("https://x.test/files/report%20v2.pdf"),
      "report v2.pdf"
    );
  });

  it("falls back to file for a URL it cannot read", () => {
    assert.equal(agentFileName("not a url"), "file");
  });

  it("treats only image media types as images", () => {
    assert.equal(
      isImageFile({ mediaType: "image/png", name: "a", url: "u" }),
      true
    );
    assert.equal(
      isImageFile({ mediaType: "application/pdf", name: "a", url: "u" }),
      false
    );
    assert.equal(isImageFile({ name: "a", url: "u" }), false);
  });
});
