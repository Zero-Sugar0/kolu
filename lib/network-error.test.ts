import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isNetworkFailure } from "./network-error";

describe("isNetworkFailure", () => {
  it("treats fetch failures as network failures in every browser", () => {
    assert.equal(isNetworkFailure(new TypeError("Failed to fetch")), true);
    assert.equal(isNetworkFailure(new TypeError("Load failed")), true);
    assert.equal(
      isNetworkFailure(
        new Error("NetworkError when attempting to fetch resource.")
      ),
      true
    );
  });

  it("does not treat server or app errors as network failures", () => {
    assert.equal(isNetworkFailure(new Error("Message limit reached.")), false);
    assert.equal(isNetworkFailure("Failed to fetch"), false);
    assert.equal(isNetworkFailure(undefined), false);
  });
});
