import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { recipeTickTarget } from "@/lib/recipes/tick-schedule";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_WORKER_BASE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

const saved = new Map<string, string | undefined>();
for (const key of ENV_KEYS) {
  saved.set(key, process.env[key]);
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = saved.get(key);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

describe("recipe tick target", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("keeps the hourly dispatch on the primary origin when the split is off", () => {
    delete process.env.QSTASH_WORKER_BASE_URL;
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    assert.deepEqual(recipeTickTarget(), {
      origin: "https://yed.example.com",
      path: "/api/agent/recipes",
    });
  });

  it("runs the cheap due-check on the worker when the split is on", () => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    process.env.QSTASH_WORKER_BASE_URL = "https://yed-worker.up.railway.app";
    assert.deepEqual(recipeTickTarget(), {
      origin: "https://yed-worker.up.railway.app",
      path: "/api/agent/recipes-tick",
    });
  });
});

describe("recipe tick routes", () => {
  it("wakes Vercel only after the worker sees due recipes, and starts workflows on Vercel", () => {
    const tick = readFileSync(
      join(process.cwd(), "app/api/agent/recipes-tick/route.ts"),
      "utf8"
    );
    const dispatch = readFileSync(
      join(process.cwd(), "lib/recipes/dispatch.ts"),
      "utf8"
    );
    assert.match(tick, /listDueRecipes/);
    assert.match(tick, /wakeRecipeDispatch/);
    assert.equal(tick.includes("durableRecipeRun"), false);
    assert.equal(tick.includes("startRecipeRun"), false);
    assert.match(dispatch, /start\(durableRecipeRun/);
  });
});
