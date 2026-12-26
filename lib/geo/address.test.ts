import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listCountries, resolveCountry } from "./countries";
import { resolveSubdivision, subdivisionsFor } from "./subdivisions";

describe("country list", () => {
  it("includes a comprehensive set of country names", () => {
    const countries = listCountries();
    assert.ok(countries.length > 180);
    assert.ok(countries.some((country) => country.code === "GH"));
    assert.ok(countries.some((country) => country.name === "United States"));
  });

  it("resolves names, codes, and common aliases", () => {
    assert.equal(resolveCountry("Ghana")?.code, "GH");
    assert.equal(resolveCountry("US")?.name, "United States");
    assert.equal(resolveCountry("UK")?.code, "GB");
    assert.equal(resolveCountry("Atlantis")?.name, "Atlantis");
    assert.equal(resolveCountry(""), null);
  });
});

describe("state and region lists", () => {
  it("returns states for countries that have them", () => {
    assert.ok(subdivisionsFor("US").includes("California"));
    assert.ok(subdivisionsFor("GH").includes("Greater Accra"));
    assert.equal(subdivisionsFor("VA").length, 0);
  });

  it("keeps a saved state, including a US abbreviation", () => {
    assert.equal(resolveSubdivision("US", "CA"), "California");
    assert.equal(resolveSubdivision("US", "Texas"), "Texas");
    assert.equal(resolveSubdivision("GH", "Greater Accra"), "Greater Accra");
    assert.equal(resolveSubdivision("SG", "Central"), "Central");
  });
});
