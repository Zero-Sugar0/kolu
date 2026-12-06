import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toPersistedParts } from "@/lib/ai/persisted-parts";

describe("toPersistedParts", () => {
  it("keeps a file link and replaces inline file data", () => {
    const parts = toPersistedParts([
      {
        mediaType: "image/png",
        type: "file",
        url: "/api/files/uploads/u/a.png",
      },
      {
        mediaType: "image/png",
        type: "file",
        url: "data:image/png;base64,AAAA",
      },
    ]);
    assert.deepEqual(parts[0], {
      mediaType: "image/png",
      type: "file",
      url: "/api/files/uploads/u/a.png",
    });
    assert.deepEqual(parts[1], {
      text: "[file omitted from the saved chat]",
      type: "text",
    });
  });
});
