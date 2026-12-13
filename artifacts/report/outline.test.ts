import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  escapeHtml,
  reportKeyMessage,
  reportOutline,
  slugify,
  tocHtml,
} from "@/artifacts/report/outline";

describe("slugify", () => {
  it("makes a plain id from heading text", () => {
    assert.equal(slugify("Key Findings: Q3 & Q4"), "key-findings-q3-q4");
    assert.equal(slugify("!!!"), "section");
  });
});

describe("reportOutline", () => {
  it("lists the ## sections in order, and skips the title and ### headings", () => {
    const body = "# Title\n\n## Findings\n\n### Detail\n\n## Next steps\n";
    assert.deepEqual(
      reportOutline(body).map((s) => s.text),
      ["Findings", "Next steps"]
    );
  });

  it("ignores headings inside code blocks", () => {
    const body = "## Real\n\n```md\n## Not a section\n```\n\n## Also real\n";
    assert.deepEqual(
      reportOutline(body).map((s) => s.text),
      ["Real", "Also real"]
    );
  });

  it("gives repeated headings unique ids", () => {
    const body = "## Summary\n\n## Summary\n";
    assert.deepEqual(
      reportOutline(body).map((s) => s.id),
      ["summary", "summary-2"]
    );
  });
});

describe("reportKeyMessage", () => {
  it("takes the first blockquote as the key message", () => {
    const body =
      "# Title\n\n> Revenue grew **12%** this quarter.\n> Churn fell.\n\n## Findings\n";
    assert.equal(
      reportKeyMessage(body),
      "Revenue grew 12% this quarter. Churn fell."
    );
  });

  it("is null when there is no blockquote", () => {
    assert.equal(reportKeyMessage("# Title\n\n## Findings\n"), null);
  });
});

describe("tocHtml", () => {
  it("is empty when there are fewer than two sections", () => {
    assert.equal(tocHtml([{ id: "a", text: "A" }]), "");
  });

  it("links each section and escapes its text", () => {
    const html = tocHtml([
      { id: "a", text: "A <b>" },
      { id: "b", text: "B" },
    ]);
    assert.match(html, /href="#a">A &lt;b&gt;</);
    assert.match(html, /href="#b">B</);
  });

  it("escapes HTML special characters", () => {
    assert.equal(
      escapeHtml(`<a href="x">&</a>`),
      "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;"
    );
  });
});
