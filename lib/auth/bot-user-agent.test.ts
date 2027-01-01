import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isLinkPreviewFetcher, isObviousBotUserAgent } from "./bot-user-agent";
import { isPublicPage } from "./public-pages";

describe("bot user agents", () => {
  it("treats empty and scripted clients as obvious bots", () => {
    assert.equal(isObviousBotUserAgent(""), true);
    assert.equal(isObviousBotUserAgent(null), true);
    assert.equal(isObviousBotUserAgent("curl/8.5.0"), true);
    assert.equal(isObviousBotUserAgent("python-requests/2.32.0"), true);
    assert.equal(isObviousBotUserAgent("Go-http-client/1.1"), true);
  });

  it("lets a normal browser through", () => {
    assert.equal(
      isObviousBotUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      ),
      false
    );
  });

  it("recognises link-preview fetchers", () => {
    assert.equal(isLinkPreviewFetcher("facebookexternalhit/1.1"), true);
    assert.equal(isLinkPreviewFetcher("Twitterbot/1.0"), true);
    assert.equal(isLinkPreviewFetcher("Slackbot-LinkExpanding 1.0"), true);
    assert.equal(
      isLinkPreviewFetcher(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
      ),
      false
    );
  });
});

describe("public pages", () => {
  it("includes marketing, legal, and auth pages", () => {
    assert.equal(isPublicPage("/"), true);
    assert.equal(isPublicPage("/pricing"), true);
    assert.equal(isPublicPage("/use-cases"), true);
    assert.equal(isPublicPage("/use-cases/hvac"), true);
    assert.equal(isPublicPage("/contact"), true);
    assert.equal(isPublicPage("/privacy"), true);
    assert.equal(isPublicPage("/login"), true);
    assert.equal(isPublicPage("/chat"), false);
    assert.equal(isPublicPage("/settings"), false);
  });
});
