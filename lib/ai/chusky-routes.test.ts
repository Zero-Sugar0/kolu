import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildRequest } from "@/lib/ai/tools/chuskybrowser/lib/chusky";

describe("buildRequest", () => {
  it("maps the new browser tools onto the current Chusky routes", () => {
    const userId = "user-1";
    const sessionKey = "default";

    assert.deepEqual(
      buildRequest("chusky_activate", { tabId: "t1" }, userId, sessionKey),
      {
        body: { userId },
        method: "POST",
        path: "/tabs/t1/activate",
        responseKind: "json",
      }
    );
    assert.equal(
      buildRequest("chusky_ax", { tabId: "t1" }, userId, sessionKey).path,
      "/tabs/t1/ax?userId=user-1"
    );
    assert.equal(
      buildRequest(
        "chusky_actionables",
        { limit: 10, tabId: "t1" },
        userId,
        sessionKey
      ).path,
      "/tabs/t1/actionables?limit=10&userId=user-1"
    );
    assert.equal(
      buildRequest(
        "chusky_table_rows",
        { limit: 5, offset: 2, tabId: "t1", tableId: "table-0" },
        userId,
        sessionKey
      ).path,
      "/tabs/t1/tables/table-0/rows?limit=5&offset=2&userId=user-1"
    );
    assert.deepEqual(
      buildRequest(
        "chusky_mouse_wheel",
        { deltaY: 120, tabId: "t1" },
        userId,
        sessionKey
      ).body,
      { deltaY: 120, userId }
    );
    assert.equal(
      buildRequest(
        "chusky_drag",
        { end: { x: 2, y: 3 }, start: { x: 0, y: 1 }, tabId: "t1" },
        userId,
        sessionKey
      ).path,
      "/tabs/t1/drag"
    );
    assert.deepEqual(
      buildRequest(
        "chusky_init_script",
        { script: "void 0", tabId: "t1", world: "isolated" },
        userId,
        sessionKey
      ).body,
      { script: "void 0", userId, world: "isolated" }
    );
    assert.equal(
      buildRequest("chusky_export_storage_state", {}, userId, sessionKey).path,
      "/sessions/user-1/storage_state"
    );
    assert.deepEqual(
      buildRequest(
        "chusky_import_local_storage",
        {
          origins: [
            {
              localStorage: [{ name: "k", value: "v" }],
              origin: "https://example.com",
            },
          ],
        },
        userId,
        sessionKey
      ),
      {
        body: {
          origins: [
            {
              localStorage: [{ name: "k", value: "v" }],
              origin: "https://example.com",
            },
          ],
        },
        method: "POST",
        path: "/sessions/user-1/local-storage",
        responseKind: "json",
      }
    );
    assert.equal(
      buildRequest("chusky_back", { tabId: "t1" }, userId, sessionKey).path,
      "/tabs/t1/back"
    );
    assert.equal(
      buildRequest("chusky_forward", { tabId: "t1" }, userId, sessionKey).path,
      "/tabs/t1/forward"
    );
    assert.equal(
      buildRequest("chusky_refresh", { tabId: "t1" }, userId, sessionKey).path,
      "/tabs/t1/refresh"
    );
    assert.deepEqual(
      buildRequest(
        "chusky_press",
        { key: "Enter", tabId: "t1" },
        userId,
        sessionKey
      ).body,
      { key: "Enter", userId }
    );
    assert.equal(
      buildRequest(
        "chusky_links",
        { limit: 5, offset: 1, tabId: "t1" },
        userId,
        sessionKey
      ).path,
      "/tabs/t1/links?limit=5&offset=1&userId=user-1"
    );
    assert.equal(
      buildRequest(
        "chusky_images",
        { includeData: true, limit: 3, maxBytes: 1000, tabId: "t1" },
        userId,
        sessionKey
      ).path,
      "/tabs/t1/images?includeData=true&limit=3&maxBytes=1000&userId=user-1"
    );
  });

  it("keeps userId off the tool input and on the server request", () => {
    const spec = buildRequest(
      "chusky_press",
      { key: "Escape", tabId: "t1", userId: "attacker" },
      "owner-1",
      "default"
    );
    assert.deepEqual(spec.body, { key: "Escape", userId: "owner-1" });
  });
});
