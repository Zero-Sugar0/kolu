import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isReadOnlyTool } from "@/lib/workflows/read-only-tool";

describe("isReadOnlyTool", () => {
  it("lets read-style tools run again on a replay", () => {
    for (const name of [
      "GMAIL_FETCH_EMAILS",
      "HUBSPOT_LIST_CONTACTS",
      "SEARCH_LEADS",
      "get_calendar_events",
      "check_status",
    ]) {
      assert.equal(isReadOnlyTool(name), true, name);
    }
  });

  it("guards every write-style or unknown tool, including ones the old list missed", () => {
    for (const name of [
      "GMAIL_SEND_EMAIL",
      "CALENDAR_INSERT_EVENT",
      "NOTION_APPEND_BLOCK",
      "WEBFLOW_PUBLISH_SITE",
      "HUBSPOT_PATCH_CONTACT",
      "GITHUB_MERGE_PULL_REQUEST",
      "SOMETHING_NEW_DOES_THINGS",
    ]) {
      assert.equal(isReadOnlyTool(name), false, name);
    }
  });
});
