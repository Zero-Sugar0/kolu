import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isMemberOnlyPage } from "@/lib/guest-access";

describe("isMemberOnlyPage", () => {
  it("blocks member pages and their subpages", () => {
    for (const path of [
      "/apps",
      "/calls",
      "/calls/abc",
      "/operations",
      "/settings?tab=business",
      "/workbook",
    ]) {
      assert.equal(isMemberOnlyPage(path.split("?")[0]), true, path);
    }
  });

  it("leaves chat, documents and sign-in open", () => {
    for (const path of ["/", "/chat/abc", "/login", "/register"]) {
      assert.equal(isMemberOnlyPage(path), false, path);
    }
  });
});
