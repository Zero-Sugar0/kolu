import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

const STATIC_IMPORT =
  /(?:^|\n)(?:import|export)(?!\s+type\b)(?:[\s\S]*?)\sfrom\s+["']([^"']+)["']|(?:^|\n)import\s+["']([^"']+)["']/g;

function resolveLocal(fromFile: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) {
    return resolveExisting(join(ROOT, specifier.slice(2)));
  }
  if (specifier.startsWith(".")) {
    return resolveExisting(resolve(dirname(fromFile), specifier));
  }
  return null;
}

function resolveExisting(base: string): string | null {
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];
  for (const candidate of candidates) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

function staticImportGraph(entry: string): Set<string> {
  const seen = new Set<string>();
  const stack = [entry];
  while (stack.length > 0) {
    const file = stack.pop();
    if (!file || seen.has(file)) {
      continue;
    }
    seen.add(file);
    const source = readFileSync(file, "utf8");
    STATIC_IMPORT.lastIndex = 0;
    let match = STATIC_IMPORT.exec(source);
    while (match) {
      const specifier = match[1] ?? match[2];
      const resolved = specifier ? resolveLocal(file, specifier) : null;
      if (resolved) {
        stack.push(resolved);
      }
      match = STATIC_IMPORT.exec(source);
    }
  }
  return seen;
}

function relativeGraph(entry: string): string[] {
  return [...staticImportGraph(entry)]
    .map((file) => file.slice(ROOT.length + 1))
    .sort((left, right) => left.localeCompare(right));
}

describe("idle QStash tick imports", () => {
  it("keeps the daily-check route off skills and the check-in runner", () => {
    const graph = relativeGraph(
      join(ROOT, "app/api/agent/daily-check/route.ts")
    );
    assert.equal(graph.includes("lib/skills/generated.ts"), false);
    assert.equal(graph.includes("lib/skills/catalog.ts"), false);
    assert.equal(graph.includes("lib/agent-runs/daily-check.ts"), false);
    assert.equal(graph.includes("lib/recipes/catalog.ts"), false);
  });

  it("keeps the recipe tick off the catalog, skills, and durable runner", () => {
    const graph = relativeGraph(join(ROOT, "app/api/agent/recipes/route.ts"));
    assert.equal(graph.includes("lib/skills/generated.ts"), false);
    assert.equal(graph.includes("lib/skills/catalog.ts"), false);
    assert.equal(graph.includes("lib/recipes/catalog.ts"), false);
    assert.equal(graph.includes("lib/workflows/recipe-turn.ts"), false);
    assert.equal(graph.includes("lib/recipes/runner.ts"), false);
  });

  it("keeps the worker recipe due-check off skills and the durable runner", () => {
    const graph = relativeGraph(
      join(ROOT, "app/api/agent/recipes-tick/route.ts")
    );
    assert.equal(graph.includes("lib/skills/generated.ts"), false);
    assert.equal(graph.includes("lib/skills/catalog.ts"), false);
    assert.equal(graph.includes("lib/workflows/recipe-turn.ts"), false);
    assert.equal(graph.includes("lib/recipes/runner.ts"), false);
  });

  it("does not embed skill bodies in the generated catalog", () => {
    const generated = readFileSync(
      join(ROOT, "lib/skills/generated.ts"),
      "utf8"
    );
    assert.equal(generated.includes('"body":'), false);
    assert.equal(generated.includes("YED Operator Skill"), false);
  });

  it("keeps chat, autopilot, recipes, event, and workflow entries from importing skill bodies", () => {
    const entries = [
      "app/(chat)/api/chat/route.ts",
      "app/api/agent/autopilot/route.ts",
      "app/api/agent/recipes/route.ts",
      "app/api/agent/event/route.ts",
      "lib/workflows/chat-turn.ts",
      "lib/workflows/event-turn.ts",
      "lib/workflows/skill-steps.ts",
      "lib/workflows/recipe-turn.ts",
    ];
    for (const entry of entries) {
      const graph = relativeGraph(join(ROOT, entry));
      for (const file of graph) {
        if (!file.startsWith("lib/") && !file.startsWith("app/")) {
          continue;
        }
        const source = readFileSync(join(ROOT, file), "utf8");
        assert.equal(
          source.includes("YED Operator Skill"),
          false,
          `${entry} statically imports skill bodies via ${file}`
        );
      }
    }
  });

  it("registers hourly crons for the background ticks", () => {
    const daily = readFileSync(
      join(ROOT, "lib/agent-runs/schedule.ts"),
      "utf8"
    );
    const recipes = readFileSync(
      join(ROOT, "lib/recipes/tick-schedule.ts"),
      "utf8"
    );
    const watchdog = readFileSync(
      join(ROOT, "lib/missions/watchdog-schedule.ts"),
      "utf8"
    );
    const autopilot = readFileSync(
      join(ROOT, "lib/autopilot/schedule.ts"),
      "utf8"
    );
    const memory = readFileSync(join(ROOT, "lib/memory/schedule.ts"), "utf8");
    assert.match(daily, /DAILY_CHECK_CRON = "0 \* \* \* \*"/);
    assert.match(recipes, /RECIPE_TICK_CRON = "0 \* \* \* \*"/);
    assert.match(watchdog, /WATCHDOG_CRON = "0 \* \* \* \*"/);
    assert.match(autopilot, /AUTOPILOT_CRON = "0 \* \* \* \*"/);
    assert.match(memory, /MEMORY_MAINTAIN_CRON = "0 \* \* \* \*"/);
  });
});
