import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { downloadsOf, pageStoredResult, projectFields } from "./result";

describe("projectFields", () => {
  it("keeps only the requested paths", () => {
    assert.deepEqual(
      projectFields({ items: [{ name: "Ada" }, { name: "Lin" }], skip: true }, [
        "items[].name",
      ]),
      { items: { name: ["Ada", "Lin"] } }
    );
  });
});

describe("pageStoredResult", () => {
  it("pages a long stored answer and names the next offset", () => {
    const page = pageStoredResult(
      { response: "abcdefghij", stored: true },
      { maxChars: 4, offset: 2 }
    ) as { page: { next_offset: number | null }; preview: string };
    assert.equal(page.preview, "cdef");
    assert.equal(page.page.next_offset, 6);
  });

  it("caps arrays when maxItems is set", () => {
    const page = pageStoredResult({ items: [1, 2, 3, 4] }, { maxItems: 2 }) as {
      items: number[];
    };
    assert.deepEqual(page.items, [1, 2]);
  });
});

describe("downloadsOf", () => {
  it("reads downloads from the body or the routed output", () => {
    assert.deepEqual(
      downloadsOf({ downloads: [{ url: "https://f.example/a" }] }),
      [{ url: "https://f.example/a" }]
    );
    assert.deepEqual(
      downloadsOf({ output: { downloads: [{ url: "https://f.example/b" }] } }),
      [{ url: "https://f.example/b" }]
    );
  });
});
