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

describe("ads by company and Reddit search", () => {
  const find = (name: string) => ROUTED.find((item) => item.name === name);

  it("finds Google ads by company domain, through the verified catalog id", () => {
    const spec = find("searchGoogleAds");
    assert.ok(spec, "searchGoogleAds is defined");
    assert.equal(spec.catalogId, "adyntel.google.ads.transparency");
    assert.ok(spec.fields.company_domain?.required, "needs the company domain");
  });

  it("finds TikTok ads by company domain, with the optional creator-ads flag", () => {
    const spec = find("searchTikTokAds");
    assert.ok(spec, "searchTikTokAds is defined");
    assert.equal(spec.catalogId, "adyntel.tiktok-ads.library.search.company");
    assert.ok(spec.fields.company_domain?.required);
    assert.equal(spec.fields.influencer_ads?.kind, "boolean");
  });

  it("searches LinkedIn ads by keyword, with an optional country", () => {
    const spec = find("searchLinkedInAds");
    assert.ok(spec, "searchLinkedInAds is defined");
    assert.equal(spec.catalogId, "adyntel.linkedin.search.ads.keyword");
    assert.ok(spec.fields.keyword?.required);
    assert.equal(spec.fields.country_code?.required, undefined);
  });

  it("searches Reddit posts by query, as a GET with the query string", () => {
    const spec = find("searchRedditPosts");
    assert.ok(spec, "searchRedditPosts is defined");
    assert.equal(spec.catalogId, "scrapecreators.reddit.search.posts");
    assert.equal(spec.query, true);
    assert.ok(spec.fields.query?.required);
  });

  it("exposes all four to the agent", () => {
    const names = Object.keys(createRoutedForgeTools("user-test"));
    for (const name of [
      "searchGoogleAds",
      "searchTikTokAds",
      "searchLinkedInAds",
      "searchRedditPosts",
    ]) {
      assert.ok(names.includes(name), name);
    }
  });

  it("does not offer dailyFree on Adyntel tools, which have no :free variant", () => {
    const tools = createRoutedForgeTools("user-test");
    for (const name of [
      "searchGoogleAds",
      "searchTikTokAds",
      "searchLinkedInAds",
      "searchMetaAds",
    ]) {
      const spec = ROUTED.find((item) => item.name === name);
      assert.equal(spec?.dailyFree, false, name);
      const schema = tools[name]?.inputSchema as {
        shape?: Record<string, unknown>;
      };
      assert.equal(schema.shape?.dailyFree, undefined, name);
    }
    const free = tools.searchXPosts?.inputSchema as {
      shape?: Record<string, unknown>;
    };
    assert.ok(free.shape?.dailyFree, "a routed search still offers dailyFree");
  });
});

describe("catalog tools verified against Treg", () => {
  const find = (name: string) => ROUTED.find((item) => item.name === name);

  it("keeps the Google News tool and adds the wider news search", () => {
    assert.equal(find("searchGoogleNews")?.contract, "google.serp.news");
    const news = find("searchNews");
    assert.equal(news?.catalogId, undefined);
    assert.equal(news?.contract, "web.search.news");
    assert.equal(news?.query, undefined);
    assert.ok(news?.fields.q?.required);
  });

  it("sends GET catalog ids as query parameters", () => {
    const threads = find("searchThreadsPosts");
    assert.equal(threads?.catalogId, "scrapecreators.v1-threads-search");
    assert.equal(threads?.query, true);
    assert.ok(threads?.fields.query?.required);

    const linkedInAds = find("searchLinkedInAdLibrary");
    assert.equal(linkedInAds?.catalogId, "harvestapi.linkedin.ads.search");
    assert.equal(linkedInAds?.query, true);
    assert.deepEqual(linkedInAds?.anyOf, [["keyword"], ["accountOwner"]]);

    const jobs = find("searchLinkedInJobs");
    assert.equal(jobs?.catalogId, "harvestapi.linkedin.search.jobs");
    assert.equal(jobs?.query, true);
  });

  it("uses the verified identity fields for posts, reviews and products", () => {
    assert.deepEqual(find("getLinkedInCompanyPosts")?.anyOf, [
      ["linkedin_url"],
      ["linkedin_id"],
    ]);
    assert.equal(find("getLinkedInCompanyPosts")?.catalogId, undefined);
    assert.ok(find("getGoogleMapsReviews")?.fields.place_id?.required);
    assert.equal(find("getGoogleMapsReviews")?.contract, "google.maps.reviews");
    assert.equal(find("extractStructuredPage")?.fields.schema?.kind, "json");
    assert.deepEqual(find("extractStructuredPage")?.anyOf, [
      ["url", "schema"],
      ["url", "instruction"],
    ]);
    assert.equal(
      find("searchMetaAdLibrary")?.contract,
      "meta-ads.library.search"
    );
    assert.equal(
      find("searchMetaAdLibrary")?.fields.country?.required,
      undefined
    );
    assert.equal(find("searchIndeedJobs")?.fields.start?.min, 0);
  });

  it("exposes the new tools to the agent", () => {
    const names = Object.keys(createRoutedForgeTools("user-test"));
    for (const name of [
      "getLinkedInCompanyPosts",
      "searchInstagramReels",
      "getLinkedInPosts",
      "getYouTubeComments",
      "getFacebookPosts",
      "searchThreadsPosts",
      "getDouyinVideo",
      "searchBilibiliVideos",
      "getWeiboPost",
      "searchYahoo",
      "askChatGPT",
      "askGemini",
      "extractStructuredPage",
      "searchNews",
      "getMetaAdvertiserAds",
      "searchMetaAdLibrary",
      "searchLinkedInAdLibrary",
      "searchLinkedInJobs",
      "searchIndeedJobs",
      "searchGlassdoorJobs",
      "searchRemoteOkJobs",
      "searchWeWorkRemotelyJobs",
      "getGoogleMapsReviews",
      "getG2Reviews",
      "getCapterraReviews",
      "getAmazonProduct",
      "getAmazonProductReviews",
      "searchEtsyProducts",
    ]) {
      assert.ok(names.includes(name), name);
    }
  });
});
