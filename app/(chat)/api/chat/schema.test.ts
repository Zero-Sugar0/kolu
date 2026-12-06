import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { postRequestBodySchema } from "./schema";

function body(url: string) {
  return {
    id: "3f1f2c7e-7a2b-4c1d-9e0f-1a2b3c4d5e6f",
    message: {
      id: "5a6b7c8d-1e2f-4a3b-8c9d-0e1f2a3b4c5d",
      parts: [
        { mediaType: "image/jpeg", name: "photo.jpg", type: "file", url },
      ],
      role: "user",
    },
    selectedChatModel: "anthropic/claude-haiku-5.5",
    selectedVisibilityType: "private",
  };
}

describe("chat request file links", () => {
  it("accepts an absolute link", () => {
    assert.equal(
      postRequestBodySchema.safeParse(body("https://example.com/a.jpg"))
        .success,
      true
    );
  });

  it("accepts an upload the owner made", () => {
    assert.equal(
      postRequestBodySchema.safeParse(
        body("/api/files/uploads/user-1/abc-photo.jpg")
      ).success,
      true
    );
  });

  it("refuses any other relative link", () => {
    assert.equal(
      postRequestBodySchema.safeParse(body("/etc/passwd")).success,
      false
    );
  });
});
