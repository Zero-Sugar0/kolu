import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatAddress, normalizeDomain } from "@/lib/voice/business";

describe("address", () => {
  it("formats the parts into one line, skipping empty ones", () => {
    assert.equal(
      formatAddress({
        city: "Austin",
        country: "United States",
        line1: "1 Main St",
        line2: "Suite 4",
        state: "TX",
        zip: "78701",
      }),
      "1 Main St, Suite 4, Austin, TX 78701, United States"
    );
    assert.equal(
      formatAddress({
        city: "Accra",
        country: "",
        line1: "",
        line2: "",
        state: "",
        zip: "",
      }),
      "Accra"
    );
  });
});

describe("domain", () => {
  it("cleans a pasted website down to its host", () => {
    assert.equal(
      normalizeDomain("https://www.Example.com/shop?x=1"),
      "example.com"
    );
    assert.equal(normalizeDomain("  example.co.uk  "), "example.co.uk");
    assert.equal(normalizeDomain(""), "");
  });

  it("refuses something that is not a host name", () => {
    assert.equal(normalizeDomain("not a domain"), null);
    assert.equal(normalizeDomain("localhost"), null);
  });
});
