import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildWebDocument, isWebDocument, REACT_SCRIPTS } from "./document";

describe("web documents", () => {
  it("recognises a complete page and a fragment", () => {
    assert.equal(isWebDocument("<!DOCTYPE html><html></html>"), true);
    assert.equal(isWebDocument("  <html lang='en'><body></body></html>"), true);
    assert.equal(isWebDocument("<div>card</div>"), false);
    assert.equal(isWebDocument("# Report"), false);
  });

  it("wraps a fragment in a full page", () => {
    const doc = buildWebDocument("<div>card</div>");
    assert.match(doc, /^<!doctype html>/);
    assert.match(doc, /<body><div>card<\/div><\/body>/);
    assert.match(doc, /viewport/);
  });

  it("leaves a complete page unchanged when it needs no Babel", () => {
    const page =
      "<!doctype html><html><head></head><body><p>hi</p></body></html>";
    assert.equal(buildWebDocument(page), page);
  });

  it("adds React and Babel when JSX is written without them", () => {
    const page =
      '<!doctype html><html><head></head><body><script type="text/babel">render(<App/>)</script></body></html>';
    const doc = buildWebDocument(page);
    for (const tag of REACT_SCRIPTS) {
      assert.ok(doc.includes(tag));
    }
    assert.ok(doc.indexOf("react.production") < doc.indexOf("</head>"));
  });

  it("adds only Babel when React is already loaded", () => {
    const page =
      '<!doctype html><html><head><script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script></head><body><script type="text/babel">x</script></body></html>';
    const doc = buildWebDocument(page);
    assert.ok(doc.includes(REACT_SCRIPTS[2]));
    assert.equal(doc.includes(REACT_SCRIPTS[1]), false);
  });
});
