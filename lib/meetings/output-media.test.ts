import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  automaticVideoOutput,
  jpegVideoOutput,
  stopOutputMediaBody,
  webpageOutput,
} from "./output-media";

describe("output media helpers", () => {
  it("accepts an HTTPS webpage for camera or screenshare", () => {
    assert.deepEqual(webpageOutput("https://example.com/deck"), {
      config: { url: "https://example.com/deck" },
      kind: "webpage",
    });
    assert.throws(() => webpageOutput("http://example.com"), /HTTPS/);
  });

  it("requires a JPEG Base64 avatar within Recall's size limit", () => {
    assert.equal(jpegVideoOutput("/9j/abcd").kind, "jpeg");
    assert.throws(() => jpegVideoOutput("iVBORw0KGgo"), /JPEG/);
    const output = automaticVideoOutput("/9j/abcd");
    assert.equal(output.in_call_recording.b64_data, "/9j/abcd");
    assert.equal(output.in_call_not_recording.kind, "jpeg");
  });

  it("stops only the requested camera or screenshare output", () => {
    assert.deepEqual(stopOutputMediaBody("camera"), { camera: true });
    assert.deepEqual(stopOutputMediaBody("screenshare"), { screenshare: true });
    assert.deepEqual(stopOutputMediaBody("all"), {});
  });
});
