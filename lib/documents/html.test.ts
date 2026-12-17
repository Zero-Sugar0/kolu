import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderDocumentHtml } from "@/lib/documents/html";
import type { DocumentModel } from "@/lib/documents/model";

const doc = (
  blocks: DocumentModel["blocks"],
  overrides: Partial<DocumentModel> = {}
): DocumentModel => ({
  accent: "#1e3a5f",
  blocks,
  kind: "report",
  title: "Quarterly review",
  ...overrides,
});

describe("renderDocumentHtml", () => {
  it("escapes every piece of text, so content cannot inject markup", () => {
    const html = renderDocumentHtml(
      doc([{ kind: "paragraph", text: "<script>alert(1)</script> & more" }])
    );
    assert.ok(!html.includes("<script>alert"));
    assert.ok(
      html.includes("&lt;script&gt;alert(1)&lt;/script&gt; &amp; more")
    );
  });

  it("draws every table row, with one cell per column", () => {
    const html = renderDocumentHtml(
      doc([
        {
          columns: [{ label: "Item" }, { align: "right", label: "Amount" }],
          kind: "table",
          rows: [
            ["Design", "1,200"],
            ["Build", "3,400"],
          ],
        },
      ])
    );
    assert.equal((html.match(/<tr>/g) ?? []).length, 3);
    assert.ok(html.includes("text-align:right"));
  });

  it("draws each chart kind as SVG", () => {
    for (const chart of ["bar", "line", "donut"] as const) {
      const html = renderDocumentHtml(
        doc([
          {
            chart,
            kind: "chart",
            points: [
              { label: "a", value: 2 },
              { label: "b", value: 3 },
            ],
            title: "Figures",
          },
        ])
      );
      assert.ok(html.includes("<svg"), chart);
    }
  });

  it("uses the accent colour for the report band and the invoice letterhead", () => {
    assert.ok(
      renderDocumentHtml(doc([{ kind: "paragraph", text: "x" }])).includes(
        "#1e3a5f"
      )
    );
    assert.ok(
      renderDocumentHtml(
        doc([{ kind: "paragraph", text: "x" }], { kind: "invoice" })
      ).includes("letterhead")
    );
  });

  it("puts the totals and the signature where a letter or invoice expects them", () => {
    const html = renderDocumentHtml(
      doc(
        [
          {
            items: [{ label: "Total", strong: true, value: "$1,200" }],
            kind: "totals",
          },
          { kind: "signature", name: "Joan Doe" },
        ],
        { kind: "invoice" }
      )
    );
    assert.ok(html.includes('class="totals"'));
    assert.ok(html.includes('class="signature"'));
  });
});
