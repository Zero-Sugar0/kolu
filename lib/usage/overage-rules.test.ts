import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usdToCents } from "@/lib/usage/overage-rules";

describe("usdToCents", () => {
  it("rounds to whole cents", () => {
    assert.equal(usdToCents(0.0074), 1);
    assert.equal(usdToCents(0.75), 75);
  });
});
