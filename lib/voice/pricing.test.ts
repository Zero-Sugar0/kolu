import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_MARKUP_CENTS,
  FALLBACK_BASE_CENTS,
  FALLBACK_TOLL_FREE_CENTS,
  fallbackBaseCents,
  markupFromEnv,
  priceWithMarkup,
} from "./pricing";

describe("priceWithMarkup", () => {
  it("adds the markup to Twilio's cost", () => {
    // $1.15 from Twilio plus 25 cents is $1.40.
    assert.equal(priceWithMarkup(115, 25), 140);
    assert.equal(priceWithMarkup(115, 20), 135);
  });

  it("never goes below Twilio's cost", () => {
    assert.equal(priceWithMarkup(115, -50), 115);
  });
});

describe("markupFromEnv", () => {
  it("uses the default when the value is missing or invalid", () => {
    assert.equal(markupFromEnv(undefined), DEFAULT_MARKUP_CENTS);
    assert.equal(markupFromEnv("lots"), DEFAULT_MARKUP_CENTS);
    assert.equal(markupFromEnv("-5"), DEFAULT_MARKUP_CENTS);
  });

  it("reads a whole number of cents", () => {
    assert.equal(markupFromEnv("30"), 30);
  });
});

describe("fallbackBaseCents", () => {
  it("uses the local fallback for US and Canadian local numbers", () => {
    assert.equal(FALLBACK_BASE_CENTS, 115);
    assert.equal(fallbackBaseCents("local"), 115);
    assert.equal(priceWithMarkup(fallbackBaseCents("local"), 25), 140);
  });

  it("uses the toll-free fallback when Twilio's price cannot be read", () => {
    assert.equal(FALLBACK_TOLL_FREE_CENTS, 215);
    assert.equal(fallbackBaseCents("tollFree"), 215);
    assert.equal(priceWithMarkup(fallbackBaseCents("tollFree"), 25), 240);
  });
});
