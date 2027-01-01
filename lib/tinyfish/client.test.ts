import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { isPublicHttpUrl } from "@/lib/security/public-url";
import { fetchPages, searchWeb, TinyFishError } from "@/lib/tinyfish/client";

const KEY = "test-key-not-real";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });
}

describe("isPublicHttpUrl", () => {
  it("accepts public http and https addresses", () => {
    assert.equal(isPublicHttpUrl("https://example.com/page"), true);
    assert.equal(isPublicHttpUrl("http://example.org"), true);
    assert.equal(isPublicHttpUrl("https://8.8.8.8/"), true);
  });

  it("refuses other schemes, credentials, and unparseable text", () => {
    assert.equal(isPublicHttpUrl("ftp://example.com"), false);
    assert.equal(isPublicHttpUrl("javascript:alert(1)"), false);
    assert.equal(isPublicHttpUrl("https://user:pass@example.com"), false);
    assert.equal(isPublicHttpUrl("not a url"), false);
  });

  it("refuses localhost and private or link-local addresses", () => {
    for (const url of [
      "http://localhost:3000",
      "http://127.0.0.1/",
      "http://10.1.2.3/",
      "http://192.168.0.5/",
      "http://172.20.0.1/",
      "http://169.254.169.254/latest/meta-data",
      "http://0.0.0.0/",
      "http://[::1]/",
      "http://printer.local/",
      "http://metadata.google.internal/",
      "http://2130706433/",
      "http://[::ffff:127.0.0.1]/",
    ]) {
      assert.equal(isPublicHttpUrl(url), false, url);
    }
  });

  it("still allows public hostnames that merely start with fc", () => {
    assert.equal(isPublicHttpUrl("https://fcbarcelona.example/"), true);
  });
});

describe("TinyFish client", () => {
  let previous: string | undefined;

  beforeEach(() => {
    previous = process.env.TINYFISH_API_KEY;
    process.env.TINYFISH_API_KEY = KEY;
  });

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.TINYFISH_API_KEY;
    } else {
      process.env.TINYFISH_API_KEY = previous;
    }
  });

  it("searches with the key in a header and the options in the query string", async () => {
    let seen: { headers: Headers; url: URL } | undefined;
    const fakeFetch = ((input: URL | RequestInfo, init?: RequestInit) => {
      seen = {
        headers: new Headers(init?.headers),
        url: new URL(String(input)),
      };
      return Promise.resolve(
        jsonResponse({
          results: [
            {
              position: 1,
              site_name: "example.com",
              snippet: "A short snippet.",
              title: "A page",
              url: "https://example.com/a",
            },
          ],
          total_results: 1,
        })
      );
    }) as typeof fetch;

    const { results, total } = await searchWeb(
      {
        domainType: "news",
        includeDomains: ["example.com"],
        query: "tiny search",
        recencyMinutes: 60,
      },
      { fetch: fakeFetch }
    );

    assert.equal(seen?.headers.get("X-API-Key"), KEY);
    assert.equal(seen?.url.searchParams.get("query"), "tiny search");
    assert.equal(seen?.url.searchParams.get("domain_type"), "news");
    assert.equal(seen?.url.searchParams.get("include_domains"), "example.com");
    assert.equal(seen?.url.searchParams.get("recency_minutes"), "60");
    assert.equal(total, 1);
    assert.equal(results[0]?.siteName, "example.com");
    assert.equal(results[0]?.url, "https://example.com/a");
  });

  it("turns a search error into a TinyFishError with the API's code", async () => {
    const fakeFetch = (() =>
      Promise.resolve(
        jsonResponse({ error: { code: "RATE_LIMITED" } }, 429)
      )) as typeof fetch;
    await assert.rejects(
      searchWeb({ query: "busy" }, { fetch: fakeFetch }),
      (error: unknown) =>
        error instanceof TinyFishError &&
        error.status === 429 &&
        error.code === "RATE_LIMITED"
    );
  });

  it("fetches pages with a JSON body, and reads pages and per-URL errors", async () => {
    let body: { urls: string[]; format: string } | undefined;
    const fakeFetch = ((_input: unknown, init?: RequestInit) => {
      body = JSON.parse(String(init?.body));
      return Promise.resolve(
        jsonResponse({
          errors: [
            {
              error: "page_not_found",
              status: 404,
              url: "https://example.com/missing",
            },
          ],
          results: [
            {
              description: "Desc",
              final_url: "https://example.com/",
              text: "# Hello",
              title: "Example",
              url: "https://example.com",
            },
          ],
        })
      );
    }) as typeof fetch;

    const { errors, pages } = await fetchPages(
      { urls: ["https://example.com", "https://example.com/missing"] },
      {
        fetch: fakeFetch,
        lookupAll: async () => [{ address: "8.8.8.8", family: 4 }],
      }
    );

    assert.deepEqual(body?.urls, [
      "https://example.com",
      "https://example.com/missing",
    ]);
    assert.equal(body?.format, "markdown");
    assert.equal(pages[0]?.title, "Example");
    assert.equal(pages[0]?.text, "# Hello");
    assert.equal(errors[0]?.error, "page_not_found");
    assert.equal(errors[0]?.status, 404);
  });

  it("refuses more than ten URLs before calling the network", async () => {
    let called = false;
    const fakeFetch = (() => {
      called = true;
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;
    const urls = Array.from(
      { length: 11 },
      (_, i) => `https://example.com/${i}`
    );
    await assert.rejects(fetchPages({ urls }, { fetch: fakeFetch }));
    assert.equal(called, false);
  });

  it("refuses a public hostname that resolves to a private address", async () => {
    let called = false;
    const fakeFetch = (() => {
      called = true;
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;
    await assert.rejects(
      fetchPages(
        { urls: ["https://rebinder.example/"] },
        {
          fetch: fakeFetch,
          lookupAll: async () => [{ address: "127.0.0.1", family: 4 }],
        }
      ),
      (error: unknown) =>
        error instanceof Error && error.name === "BlockedAddressError"
    );
    assert.equal(called, false);
  });

  it("reports a missing key without making a request", async () => {
    delete process.env.TINYFISH_API_KEY;
    let called = false;
    const fakeFetch = (() => {
      called = true;
      return Promise.resolve(jsonResponse({}));
    }) as typeof fetch;
    await assert.rejects(
      searchWeb({ query: "anything" }, { fetch: fakeFetch }),
      (error: unknown) =>
        error instanceof TinyFishError && error.code === "not_configured"
    );
    assert.equal(called, false);
  });
});
