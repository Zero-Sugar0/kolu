import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertPublicResolvedUrl,
  BlockedAddressError,
  fetchPublicUrl,
  isBlockedIp,
  resolvePublicAddresses,
} from "./ssrf";

describe("isBlockedIp", () => {
  it("rejects loopback, private, link-local, metadata, and mapped addresses", () => {
    for (const address of [
      "127.0.0.1",
      "10.0.0.1",
      "192.168.1.9",
      "172.16.0.4",
      "169.254.169.254",
      "0.0.0.0",
      "100.64.0.1",
      "::1",
      "fe80::1",
      "fd12:3456:789a::1",
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
    ]) {
      assert.equal(isBlockedIp(address), true, address);
    }
  });

  it("allows public unicast addresses", () => {
    assert.equal(isBlockedIp("8.8.8.8"), false);
    assert.equal(isBlockedIp("1.1.1.1"), false);
    assert.equal(isBlockedIp("2001:4860:4860::8888"), false);
  });
});

describe("resolvePublicAddresses", () => {
  it("rejects a public hostname that resolves to a private address", async () => {
    await assert.rejects(
      resolvePublicAddresses("rebinder.example", async () => [
        { address: "127.0.0.1", family: 4 },
      ]),
      BlockedAddressError
    );
  });

  it("rejects a hostname when any answer is private", async () => {
    await assert.rejects(
      resolvePublicAddresses("mixed.example", async () => [
        { address: "8.8.8.8", family: 4 },
        { address: "10.0.0.8", family: 4 },
      ]),
      BlockedAddressError
    );
  });

  it("accepts a hostname that resolves only to public addresses", async () => {
    const results = await resolvePublicAddresses("example.com", async () => [
      { address: "8.8.8.8", family: 4 },
    ]);
    assert.equal(results[0]?.address, "8.8.8.8");
  });
});

describe("assertPublicResolvedUrl", () => {
  it("refuses localhost before lookup", async () => {
    await assert.rejects(
      assertPublicResolvedUrl("http://localhost/admin"),
      BlockedAddressError
    );
  });
});

describe("fetchPublicUrl", () => {
  it("does not fetch a host that resolves privately", async () => {
    let called = false;
    await assert.rejects(
      fetchPublicUrl(
        "https://rebinder.example/secret",
        {},
        {
          fetch: () => {
            called = true;
            return Promise.resolve(new Response("nope"));
          },
          lookupAll: async () => [{ address: "169.254.169.254", family: 4 }],
        }
      ),
      BlockedAddressError
    );
    assert.equal(called, false);
  });

  it("re-checks redirect targets and refuses a private hop", async () => {
    const hops: string[] = [];
    await assert.rejects(
      fetchPublicUrl(
        "https://example.com/start",
        {},
        {
          fetch: (input) => {
            hops.push(String(input));
            return Promise.resolve(
              Response.redirect("http://127.0.0.1/latest/meta-data", 302)
            );
          },
          lookupAll: async () => [{ address: "8.8.8.8", family: 4 }],
        }
      ),
      BlockedAddressError
    );
    assert.deepEqual(hops, ["https://example.com/start"]);
  });

  it("returns the response when every hop stays public", async () => {
    const response = await fetchPublicUrl(
      "https://example.com/page",
      {},
      {
        fetch: () => Promise.resolve(new Response("ok", { status: 200 })),
        lookupAll: async () => [{ address: "8.8.8.8", family: 4 }],
      }
    );
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "ok");
  });
});
