import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listMissionEvents } from "@/lib/missions/store";

// Regression: a Date bound inside a raw sql template crashed postgres-js.
// Runs only when a database is configured.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("listMissionEvents pagination", { skip: !hasDatabase }, () => {
  it("accepts a Date cursor without a driver error", async () => {
    const page = await listMissionEvents(
      "00000000-0000-0000-0000-000000000000",
      { before: new Date(), limit: 5 }
    );
    assert.deepEqual(page.events, []);
    assert.equal(page.nextBefore, null);
  });
});
