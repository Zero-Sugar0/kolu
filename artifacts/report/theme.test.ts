import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_REPORT_THEME,
  parseReportTheme,
  REPORT_THEMES,
  reportDocument,
  reportFileName,
  reportTitle,
} from "@/artifacts/report/theme";

describe("report themes", () => {
  it("uses the named theme from the front matter and strips the block", () => {
    const { body, theme } = parseReportTheme(
      "---\ntheme: teal\n---\n# Q3 update\n\nText"
    );
    assert.equal(theme.name, "teal");
    assert.equal(body, "# Q3 update\n\nText");
  });

  it("falls back to the default theme for unknown or missing names", () => {
    assert.equal(
      parseReportTheme("---\ntheme: neon\n---\n# A").theme.name,
      DEFAULT_REPORT_THEME
    );
    const plain = parseReportTheme("# A\n\nText");
    assert.equal(plain.theme.name, DEFAULT_REPORT_THEME);
    assert.equal(plain.body, "# A\n\nText");
  });

  it("hides a front-matter block that is still streaming", () => {
    const partial = parseReportTheme("---\ntheme: te");
    assert.equal(partial.body, "");
    assert.equal(partial.theme.name, DEFAULT_REPORT_THEME);
  });

  it("gives every theme a name that matches its key", () => {
    for (const [key, theme] of Object.entries(REPORT_THEMES)) {
      assert.equal(theme.name, key);
    }
  });
});

describe("report export", () => {
  it("takes the title from the first heading", () => {
    assert.equal(reportTitle("Intro\n# **Sales** plan\n"), "Sales plan");
    assert.equal(reportTitle("no heading"), "Report");
  });

  it("makes a safe file name", () => {
    assert.equal(
      reportFileName("Sales plan: 2026!", "html"),
      "sales-plan-2026.html"
    );
    assert.equal(reportFileName("!!!", "pdf"), "report.pdf");
  });

  it("escapes the title in the document", () => {
    const doc = reportDocument("<p>x</p>", REPORT_THEMES.navy, "A <b> & C");
    assert.match(doc, /<title>A &lt;b&gt; &amp; C<\/title>/);
    assert.match(doc, /<main class="report"><p>x<\/p><\/main>/);
  });
});
