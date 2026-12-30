import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

// The skill instructions tell the agent to call find_skill, load_skill and read_skill_resource. These
// tests fail if any path gets the instructions without the tools that make them usable.

const root = process.cwd();
const SKIP = new Set([
  "lib/skills/catalog.ts",
  // The system prompt is built for chat, and chat gets the skill tools from buildChatTools (below).
  "lib/ai/prompts.ts",
  // The durable event workflow only writes the skill instructions. The skill
  // tools are attached inside the event tool step, which can load Node modules.
  "lib/workflows/event-turn.ts",
  // The step loads skill instructions for the durable event workflow. Tools
  // attach in the event tool step.
  "lib/workflows/skill-steps.ts",
]);

function files(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) {
      continue;
    }
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files(full, out);
    } else if (full.endsWith(".ts") && !full.endsWith(".test.ts")) {
      out.push(full);
    }
  }
  return out;
}

describe("skill wiring", () => {
  it("every path that gets the skill instructions also gets the skill tools", () => {
    const offenders: string[] = [];
    let found = 0;
    for (const dir of ["app", "lib"]) {
      for (const file of files(join(root, dir))) {
        const rel = relative(root, file);
        if (SKIP.has(rel)) {
          continue;
        }
        const source = readFileSync(file, "utf8");
        if (!source.includes("skillInstructions()")) {
          continue;
        }
        found += 1;
        // The tools must be spread into the tool set, not merely imported.
        if (!/\.\.\.skillTools\b/.test(source)) {
          offenders.push(rel);
        }
      }
    }
    assert.ok(
      found > 0,
      "expected at least one path to use the skill instructions"
    );
    assert.deepEqual(
      offenders,
      [],
      "these paths get the skill instructions but not the skill tools"
    );
  });

  it("the chat tool builder includes the three skill tools", () => {
    const chat = readFileSync(join(root, "lib", "ai", "chat-tools.ts"), "utf8");
    for (const name of ["find_skill", "load_skill", "read_skill_resource"]) {
      assert.ok(chat.includes(name), `chat tools are missing ${name}`);
    }
  });

  it("the durable event tool step includes the skill tools", () => {
    const source = readFileSync(
      join(root, "lib", "workflows", "event-tool-steps.ts"),
      "utf8"
    );
    assert.match(source, /skillTools/);
  });

  it("the shared skill tool set includes find, load and read", () => {
    const shared = readFileSync(
      join(root, "lib", "ai", "tools", "skill-tools.ts"),
      "utf8"
    );
    for (const name of ["find_skill", "load_skill", "read_skill_resource"]) {
      assert.ok(
        shared.includes(name),
        `the shared skill tools are missing ${name}`
      );
    }
  });
});
