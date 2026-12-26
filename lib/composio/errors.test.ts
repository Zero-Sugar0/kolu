import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyAppError } from "@/lib/composio/errors";

describe("classifyAppError", () => {
  it("asks the owner to reconnect on OAuth expiry", () => {
    const result = classifyAppError({
      message: "OAuth token expired",
      status: 401,
    });
    assert.equal(result.kind, "oauth");
    assert.equal(result.retryable, false);
    assert.match(result.guidance, /reconnect/);
  });

  it("waits on rate limits and does not blindly retry writes", () => {
    const result = classifyAppError({ message: "rate limit", status: 429 });
    assert.equal(result.kind, "rate-limit");
    assert.match(result.guidance, /Do not retry a send/);
  });

  it("treats 5xx as transient", () => {
    assert.equal(classifyAppError({ status: 503 }).kind, "transient");
  });

  it("stops on permission errors", () => {
    const result = classifyAppError({ message: "forbidden", status: 403 });
    assert.equal(result.kind, "permission");
    assert.equal(result.retryable, false);
  });

  it("asks for corrected inputs on malformed calls", () => {
    assert.equal(
      classifyAppError({ message: "validation failed", status: 422 }).kind,
      "malformed"
    );
  });
});
