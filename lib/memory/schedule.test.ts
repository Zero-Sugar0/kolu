import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("memory maintain schedule", () => {
  it("runs on the hour with the other hourly ticks", () => {
    const source = readFileSync(
      new URL("./schedule.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /MEMORY_MAINTAIN_CRON = "0 \* \* \* \*"/);
    assert.equal(source.includes("15 * * * *"), false);
  });

  it("reconciles by path with a cron match so the old :15 tick is replaced", () => {
    const source = readFileSync(
      new URL("./schedule.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /requireCronMatch: true/);
    assert.match(source, /\/api\/agent\/memory-maintain/);
  });
});
