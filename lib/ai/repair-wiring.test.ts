import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

// Every place the model is called WITH TOOLS must repair invalid tool input. A new call site without the
// repair would send the same avoidable error back to the owner, so this test fails until it is wired.
// A call that sends no tools (a summary, an image description) cannot make a tool call, so it is not checked.

const root = process.cwd();
const CALL = /\b(streamText|generateText)\(|new ToolLoopAgent\(/;
const REPAIR = /repairToolCall|repairDurableToolCall/;
const TOOLS = /\btools\s*[:,}]/;

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) {
      continue;
    }
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      sources(full, out);
    } else if (full.endsWith(".ts") && !full.endsWith(".test.ts")) {
      out.push(full);
    }
  }
  return out;
}

describe("tool input repair is wired everywhere the model is called", () => {
  it("every file that calls the model with tools also sets the repair", () => {
    const missing: string[] = [];
    let calls = 0;
    for (const dir of ["app", "lib"]) {
      for (const file of sources(join(root, dir))) {
        const source = readFileSync(file, "utf8");
        if (!CALL.test(source) || !TOOLS.test(source)) {
          continue;
        }
        calls += 1;
        if (!REPAIR.test(source)) {
          missing.push(relative(root, file));
        }
      }
    }
    assert.ok(calls > 0, "expected to find model call sites");
    assert.deepEqual(
      missing,
      [],
      "these call the model without a tool input repair"
    );
  });
});
