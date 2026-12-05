import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_MARKUP_CENTS,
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
