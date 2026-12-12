import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { codeLanguage, codeLines } from "@/artifacts/report/code-lines";

describe("codeLines", () => {
  it("gives every line its own row", () => {
    assert.deepEqual(
      codeLines("const a = 1;\nconst b = 2;\nconsole.log(a + b);"),
      ["const a = 1;", "const b = 2;", "console.log(a + b);"]
    );
  });

  it("does not add a line for a final newline", () => {
    assert.deepEqual(codeLines("one\ntwo\n"), ["one", "two"]);
  });

  it("keeps blank lines inside the block", () => {
    assert.deepEqual(codeLines("a\n\nb"), ["a", "", "b"]);
  });

  it("handles Windows line endings", () => {
    assert.deepEqual(codeLines("a\r\nb\r\n"), ["a", "b"]);
  });

  it("keeps a single-line block as one row", () => {
    assert.deepEqual(codeLines("ls -la"), ["ls -la"]);
  });
});

describe("codeLanguage", () => {
  it("uses the language named on the fence", () => {
    assert.equal(codeLanguage("TypeScript"), "typescript");
    assert.equal(codeLanguage("c++ title"), "c++");
  });

  it("falls back to code for missing or unsafe names", () => {
    assert.equal(codeLanguage(undefined), "code");
    assert.equal(codeLanguage("<script>"), "code");
  });
});
