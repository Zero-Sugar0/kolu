import assert from "node:assert/strict";
import { test } from "node:test";
import { ownerCron } from "@/lib/timers/cron-zone";

test("a cron is prefixed with the owner's zone", () => {
  assert.deepEqual(ownerCron("0 9 * * 1-5", "Africa/Accra"), {
    cron: "CRON_TZ=Africa/Accra 0 9 * * 1-5",
  });
});

test("no saved zone is an error, not a UTC cron", () => {
  const result = ownerCron("0 9 * * 1-5", undefined);
  assert.equal(result.cron, undefined);
  assert.match(result.error ?? "", /setTimeZone/);
});

test("an unknown zone is rejected", () => {
  assert.match(ownerCron("0 9 * * *", "Mars/Olympus").error ?? "", /Unknown/);
});

test("a cron that already names a zone is rejected", () => {
  assert.ok(ownerCron("CRON_TZ=UTC 0 9 * * *", "UTC").error);
});
