import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRoutedForgeTools, ROUTED } from "./forge-routed";

describe("routed capability specs", () => {
  it("has unique tool names and unique contracts", () => {
    const names = ROUTED.map((spec) => spec.name);
    const contracts = ROUTED.map((spec) => spec.contract);
    assert.equal(new Set(names).size, names.length);
    assert.equal(new Set(contracts).size, contracts.length);
  });

  it("only refers to fields it declares in its identity groups", () => {
    for (const spec of ROUTED) {
      for (const group of spec.anyOf ?? []) {
        for (const key of group) {
          assert.ok(
            key in spec.fields,
            `${spec.name}: identity field ${key} is not declared`
          );
        }
      }
    }
  });

  it("gives every tool a summary that names its job", () => {
    for (const spec of ROUTED) {
      assert.ok(spec.summary.length > 40, `${spec.name} needs a real summary`);
    }
  });

  it("enables the verify header only on the finders that document it", () => {
    const verifying = ROUTED.filter((spec) => spec.verify)
      .map((spec) => spec.contract)
      .sort((a, b) => a.localeCompare(b));
    assert.deepEqual(verifying, [
      "people.email.find",
      "people.email.find.personal",
      "people.phone.find",
    ]);
  });
});

describe("social and ads search tools", () => {
  it("searches TikTok videos through its routed capability", () => {
    const spec = ROUTED.find((item) => item.name === "searchTikTokVideos");
    assert.ok(spec, "searchTikTokVideos is defined");
    assert.equal(spec.catalogId, undefined);
    assert.equal(spec.contract, "tiktok.search.videos");
    assert.ok(spec.fields.q?.required, "a search needs words");
  });

  it("searches Meta ads through the verified catalog id, with a keyword and a country", () => {
    const spec = ROUTED.find((item) => item.name === "searchMetaAds");
    assert.ok(spec, "searchMetaAds is defined");
    assert.equal(spec.catalogId, "adyntel.meta-ads.library.search");
    assert.ok(spec.fields.keyword?.required, "an ad search needs a keyword");
    assert.ok(
      spec.fields.country_code,
      "an ad search can be limited to a country"
    );
  });

  it("exposes both tools to the agent", () => {
    const names = Object.keys(createRoutedForgeTools("user-test"));
    assert.ok(names.includes("searchMetaAds"));
    assert.ok(names.includes("searchTikTokVideos"));
  });
});

describe("X post search", () => {
  it("searches X posts through the routed capability, with the query as the only required input", () => {
    const spec = ROUTED.find((item) => item.name === "searchXPosts");
    assert.ok(spec, "searchXPosts is defined");
    assert.equal(spec.catalogId, undefined);
    assert.equal(spec.contract, "x.search.posts");
    assert.ok(spec.fields.q?.required, "a search needs words");
  });
});
