import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  areaCodePlaceholder,
  isNanpAreaCode,
  isNanpE164,
  isTollFreeAreaCode,
  numberKindFromAreaCode,
  numberKindFromE164,
  parseNumberCountry,
} from "./number-country";

describe("parseNumberCountry", () => {
  it("defaults missing or empty values to the United States", () => {
    assert.equal(parseNumberCountry(undefined), "US");
    assert.equal(parseNumberCountry(null), "US");
    assert.equal(parseNumberCountry(""), "US");
    assert.equal(parseNumberCountry("  "), "US");
  });

  it("accepts US and CA in any case", () => {
    assert.equal(parseNumberCountry("US"), "US");
    assert.equal(parseNumberCountry("ca"), "CA");
    assert.equal(parseNumberCountry(" Ca "), "CA");
  });

  it("rejects countries Yed does not sell", () => {
    assert.equal(parseNumberCountry("GB"), null);
    assert.equal(parseNumberCountry("USA"), null);
  });
});

describe("NANP area codes", () => {
  it("accepts any three-digit code, including Canadian ones", () => {
    for (const areaCode of ["415", "416", "647", "514", "604", "403", "613"]) {
      assert.equal(isNanpAreaCode(areaCode), true);
    }
  });

  it("rejects codes that are not three digits", () => {
    assert.equal(isNanpAreaCode("41"), false);
    assert.equal(isNanpAreaCode("4160"), false);
    assert.equal(isNanpAreaCode("ABC"), false);
  });

  it("treats assigned toll-free codes as toll-free for both countries", () => {
    assert.equal(isTollFreeAreaCode("800"), true);
    assert.equal(isTollFreeAreaCode("888"), true);
    assert.equal(numberKindFromAreaCode("833"), "tollFree");
    assert.equal(numberKindFromAreaCode("416"), "local");
    assert.equal(numberKindFromAreaCode(undefined), "local");
  });
});

describe("NANP E.164 numbers", () => {
  it("accepts US and Canadian +1 numbers", () => {
    assert.equal(isNanpE164("+14165550100"), true);
    assert.equal(isNanpE164("+14155550100"), true);
    assert.equal(numberKindFromE164("+18005550100"), "tollFree");
    assert.equal(numberKindFromE164("+16045550100"), "local");
  });

  it("rejects numbers that are not +1 plus ten digits", () => {
    assert.equal(isNanpE164("+442071838750"), false);
    assert.equal(isNanpE164("4165550100"), false);
  });
});

describe("areaCodePlaceholder", () => {
  it("shows Canadian examples when Canada is selected", () => {
    assert.equal(areaCodePlaceholder("CA"), "e.g. 416, 604, 514");
    assert.equal(areaCodePlaceholder("US"), "e.g. 415, 212, 305");
  });
});
