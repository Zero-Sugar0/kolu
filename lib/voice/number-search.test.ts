import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  availableNumbersUrl,
  numberPricingUrl,
  parseNumberSearchParams,
  priceCentsFromTwilio,
} from "./number-search";

describe("parseNumberSearchParams", () => {
  it("defaults to US local search when country is omitted", () => {
    const parsed = parseNumberSearchParams(new URLSearchParams());
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.query.country, "US");
      assert.equal(parsed.query.kind, "local");
    }
  });

  it("accepts Canada and Canadian area codes", () => {
    const parsed = parseNumberSearchParams(
      new URLSearchParams({ areaCode: "416", country: "CA" })
    );
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.deepEqual(parsed.query, {
        areaCode: "416",
        contains: undefined,
        country: "CA",
        kind: "local",
      });
    }
  });

  it("searches toll-free inventory for a toll-free area code", () => {
    const parsed = parseNumberSearchParams(
      new URLSearchParams({ areaCode: "800", country: "US" })
    );
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.query.kind, "tollFree");
    }
  });

  it("rejects an unsupported country or a short area code", () => {
    assert.equal(
      parseNumberSearchParams(new URLSearchParams({ country: "GB" })).ok,
      false
    );
    assert.equal(
      parseNumberSearchParams(new URLSearchParams({ areaCode: "41" })).ok,
      false
    );
  });
});

describe("Twilio number URLs", () => {
  it("searches US and CA local inventory with the area code", () => {
    const us = availableNumbersUrl("ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", {
      areaCode: "415",
      country: "US",
      kind: "local",
    });
    const ca = availableNumbersUrl("ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", {
      areaCode: "604",
      country: "CA",
      kind: "local",
    });
    assert.match(us, /AvailablePhoneNumbers\/US\/Local\.json/);
    assert.match(us, /AreaCode=415/);
    assert.match(ca, /AvailablePhoneNumbers\/CA\/Local\.json/);
    assert.match(ca, /AreaCode=604/);
  });

  it("searches toll-free inventory when the kind is tollFree", () => {
    const url = availableNumbersUrl("ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", {
      areaCode: "888",
      country: "CA",
      kind: "tollFree",
    });
    assert.match(url, /AvailablePhoneNumbers\/CA\/TollFree\.json/);
    assert.match(url, /AreaCode=888/);
  });

  it("prices US and CA numbers from the matching country resource", () => {
    assert.equal(
      numberPricingUrl("US"),
      "https://pricing.twilio.com/v1/PhoneNumbers/Countries/US"
    );
    assert.equal(
      numberPricingUrl("CA"),
      "https://pricing.twilio.com/v1/PhoneNumbers/Countries/CA"
    );
  });
});

describe("priceCentsFromTwilio", () => {
  const prices = [
    { base_price: "1.15", number_type: "local" },
    { base_price: "2.15", number_type: "toll free" },
  ];

  it("reads the local and toll-free monthly prices in cents", () => {
    assert.equal(priceCentsFromTwilio(prices, "local"), 115);
    assert.equal(priceCentsFromTwilio(prices, "tollFree"), 215);
  });

  it("returns null when Twilio omits that type", () => {
    assert.equal(priceCentsFromTwilio([], "local"), null);
    assert.equal(priceCentsFromTwilio(null, "tollFree"), null);
  });
});
