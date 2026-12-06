import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  normalizeTags,
  scoreEntry,
  searchTerms,
  validateKnowledge,
} from "@/lib/knowledge/rules";

describe("validateKnowledge", () => {
  it("trims, normalises tags and keeps a valid entry", () => {
    const entry = validateKnowledge({
      content: "  Open 9 to 5  ",
      tags: ["Opening Hours", "hours"],
      title: " Hours ",
    });
    assert.deepEqual(entry, {
      content: "Open 9 to 5",
      tags: ["opening-hours", "hours"],
      title: "Hours",
    });
  });

  it("refuses an empty title or content", () => {
    assert.throws(() => validateKnowledge({ content: "x", title: "  " }));
    assert.throws(() => validateKnowledge({ content: "  ", title: "Hours" }));
  });
});

describe("normalizeTags", () => {
  it("drops duplicates and empty tags", () => {
    assert.deepEqual(normalizeTags(["Refund", "refund", " ", ""]), ["refund"]);
  });
});

describe("search", () => {
  it("ignores short noise words", () => {
    assert.deepEqual(
      searchTerms("What is the refund policy?"),
      ["what", "the", "refund", "policy"].filter((t) => t.length > 2)
    );
  });

  it("ranks a title hit above a content hit", () => {
    const titled = scoreEntry(
      { content: "", tags: [], title: "Refund policy" },
      ["refund"]
    );
    const mentioned = scoreEntry(
      { content: "we discuss refund", tags: [], title: "FAQ" },
      ["refund"]
    );
    assert.ok(titled > mentioned);
    assert.equal(
      scoreEntry({ content: "x", tags: [], title: "y" }, ["refund"]),
      0
    );
  });
});
