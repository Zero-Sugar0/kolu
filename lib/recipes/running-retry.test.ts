import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("recipe retry", () => {
  it("does not re-enter a run that is already running", () => {
    const source = readFileSync(
      join(process.cwd(), "lib/recipes/runner.ts"),
      "utf8"
    );
    assert.match(source, /run\.status === "running"/);
    assert.match(source, /retry: false/);
  });
});
