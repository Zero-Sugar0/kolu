import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isLongOutput,
  LONG_OUTPUT_WORDS,
  placementFor,
} from "@/lib/documents/placement";

const none = new Set<string>();

describe("isLongOutput", () => {
  it("treats output over the word limit as a document", () => {
    assert.equal(LONG_OUTPUT_WORDS, 300);
    assert.equal(isLongOutput("word ".repeat(300)), false);
    assert.equal(isLongOutput("word ".repeat(301)), true);
    assert.equal(isLongOutput("   "), false);
  });
});

describe("placementFor", () => {
  it("prefers Notion when it is connected, for any kind of output", () => {
    const all = new Set(["notion", "googledocs", "googlesheets"]);
    assert.equal(placementFor("document", all).home, "notion");
    assert.equal(placementFor("table", all).home, "notion");
  });

  it("uses Google Sheets for a table and Google Docs for writing", () => {
    assert.equal(
      placementFor("table", new Set(["googlesheets"])).home,
      "google-sheets"
    );
    assert.equal(
      placementFor("document", new Set(["googledocs"])).home,
      "google-docs"
    );
    assert.equal(
      placementFor("document", new Set(["googledrive"])).home,
      "google-docs"
    );
  });

  it("does not put a table in a Google Doc, or writing in a Sheet", () => {
    assert.equal(placementFor("table", new Set(["googledocs"])).home, "yed");
    assert.equal(
      placementFor("document", new Set(["googlesheets"])).home,
      "yed"
    );
  });

  it("keeps the output in Yed when nothing is connected, so it is never lost", () => {
    assert.equal(placementFor("document", none).home, "yed");
    assert.equal(placementFor("table", none).home, "yed");
  });
});
