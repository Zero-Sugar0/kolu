import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withTimeout } from "@/lib/tools/with-timeout";

describe("withTimeout", () => {
  it("returns the result when the work finishes in time", async () => {
    assert.equal(
      await withTimeout(Promise.resolve("done"), 1000, "late"),
      "done"
    );
  });

  it("returns the fallback when the work takes too long", async () => {
    const slow = new Promise<string>((resolve) =>
      setTimeout(() => resolve("done"), 200)
    );
    assert.equal(await withTimeout(slow, 20, "late"), "late");
  });

  it("returns the error when the work fails in time", async () => {
    await assert.rejects(
      withTimeout(Promise.reject(new Error("boom")), 1000, "late"),
      /boom/
    );
  });
});
