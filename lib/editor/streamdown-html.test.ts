import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { JSDOM } from "jsdom";
import { DOMParser } from "prosemirror-model";
import { documentSchema } from "./config";
import { buildContentFromDocument } from "./markdown";
import { normalizeStreamdownHtml } from "./streamdown-html";

function withDom<T>(html: string, run: (root: HTMLElement) => T): T {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`);
  const previous = {
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    window: globalThis.window,
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: dom.window,
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: dom.window.document,
  });
  Object.defineProperty(globalThis, "HTMLElement", {
    configurable: true,
    value: dom.window.HTMLElement,
  });
  try {
    return run(dom.window.document.body);
  } finally {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: previous.window,
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: previous.document,
    });
    Object.defineProperty(globalThis, "HTMLElement", {
      configurable: true,
      value: previous.HTMLElement,
    });
  }
}

describe("normalizeStreamdownHtml", () => {
  it("turns Streamdown bold, links and table chrome into editor HTML", () => {
    withDom(
      `<p>Hello <span data-streamdown="strong">world</span> and <button data-streamdown="link" data-href="https://example.com">site</button></p>
       <div data-streamdown="table-wrapper"><div><button title="Copy table"></button></div><table><thead><tr><th style="text-align:right">Qty</th></tr></thead><tbody><tr><td style="text-align:right"><span data-streamdown="strong">3</span></td></tr></tbody></table></div>`,
      (root) => {
        normalizeStreamdownHtml(root);
        assert.equal(root.querySelector("[data-streamdown=strong]"), null);
        assert.equal(root.querySelector("strong")?.textContent, "world");
        assert.equal(
          root.querySelector("a")?.getAttribute("href"),
          "https://example.com"
        );
        assert.equal(
          root.querySelector("[data-streamdown=table-wrapper]"),
          null
        );
        assert.equal(root.querySelector("table")?.parentElement, root);
        assert.equal(root.querySelector("th")?.getAttribute("align"), "right");
      }
    );
  });
});

describe("Streamdown HTML to ProseMirror", () => {
  it("round-trips a table with bold, a link and alignment", () => {
    withDom(
      `<p>Intro</p><table><thead><tr><th align="left">Name</th><th align="right">Qty</th></tr></thead><tbody><tr><td align="left"><strong>Apple</strong></td><td align="right"><a href="https://example.com">3</a></td></tr></tbody></table>`,
      (root) => {
        const parser = DOMParser.fromSchema(documentSchema);
        const doc = parser.parse(root);
        assert.deepEqual(
          doc.content.content.map((node) => node.type.name),
          ["paragraph", "table"]
        );
        const markdown = buildContentFromDocument(doc);
        assert.match(markdown, /\| :--- \| ---: \|/);
        assert.match(markdown, /\*\*Apple\*\*/);
        assert.match(markdown, /\[3\]\(https:\/\/example.com\)/);
      }
    );
  });
});

describe("text artifact table styles", () => {
  it("keeps words intact and scrolls wide tables sideways", () => {
    const css = readFileSync(
      new URL("../../app/globals.css", import.meta.url),
      "utf8"
    );
    assert.match(css, /\.pm-table-wrap/);
    assert.match(css, /overflow-x:\s*auto/);
    assert.match(css, /overflow-wrap:\s*normal/);
    assert.match(css, /min-width:\s*8rem/);
    assert.match(css, /padding-right:\s*3\.5rem/);
    assert.match(css, /\.prose \.ProseMirror \{[\s\S]*min-width:\s*0/);
    assert.match(css, /\.prose \.ProseMirror \{[\s\S]*max-width:\s*100%/);
    assert.match(css, /\.prose \.ProseMirror \{[\s\S]*overflow-x:\s*hidden/);
    assert.match(css, /\.pm-table-wrap \{[\s\S]*overflow-x:\s*auto/);
    assert.match(css, /\.pm-table-wrap \{[\s\S]*max-width:\s*100%/);
  });
});
