import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PublicError } from "@/lib/public-error";
import {
  clientSafeActionError,
  clientSafeError,
  clientSafeErrorResponse,
} from "./client-error";

describe("clientSafeError", () => {
  it("keeps typed public validation messages", () => {
    const result = clientSafeError(
      new PublicError("A knowledge entry needs a title."),
      "Could not save.",
      "knowledge"
    );
    assert.equal(result.error, "A knowledge entry needs a title.");
    assert.equal(result.status, 400);
    assert.equal(result.ref, undefined);
  });

  it("hides raw internals and returns a reference id", () => {
    const result = clientSafeError(
      new Error('relation "secret_table" does not exist'),
      "The file could not be saved.",
      "memory-files"
    );
    assert.match(
      result.error,
      /^The file could not be saved\. Reference: [0-9a-f]{8}\.$/
    );
    assert.equal(result.error.includes("secret_table"), false);
    assert.equal(result.status, 500);
    assert.equal(typeof result.ref, "string");
  });

  it("does not put a stack trace in the client payload", async () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at secret (/app/lib/db.ts:1:1)";
    const response = clientSafeErrorResponse(
      error,
      "Something went wrong.",
      "test"
    );
    const body = (await response.json()) as { error: string; ref?: string };
    assert.equal(body.error.includes("secret"), false);
    assert.equal(body.error.includes("db.ts"), false);
    assert.equal(typeof body.ref, "string");
    assert.equal(response.status, 500);
  });

  it("returns a generic action error for unexpected failures", () => {
    const result = clientSafeActionError(
      new Error("ECONNREFUSED 10.0.0.4:5432"),
      "Could not generate a channel code.",
      "channels"
    );
    assert.equal(result.error.includes("ECONNREFUSED"), false);
    assert.match(result.error, /Reference: [0-9a-f]{8}/);
  });
});
