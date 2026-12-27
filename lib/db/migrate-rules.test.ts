import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { migrationsAreRequired } from "@/lib/db/migrate-rules";

describe("migrationsAreRequired", () => {
  it("requires a database URL on Vercel and in production", () => {
    assert.equal(migrationsAreRequired({ VERCEL: "1" }), true);
    assert.equal(migrationsAreRequired({ NODE_ENV: "production" }), true);
  });

  it("lets a local build skip when no database is configured", () => {
    assert.equal(migrationsAreRequired({ NODE_ENV: "development" }), false);
    assert.equal(migrationsAreRequired({}), false);
  });
});
