import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  browserMinutesIdempotencyKey,
  callMinutesIdempotencyKey,
  catalogOverageIdempotencyKey,
  extraNumberIdempotencyKey,
  meetingMinutesIdempotencyKey,
  utcBillingPeriod,
} from "./charge-keys";

describe("billing idempotency keys", () => {
  it("uses the UTC year and month as the extra-number billing period", () => {
    assert.equal(utcBillingPeriod(new Date("2026-12-31T23:00:00Z")), "2026-12");
    assert.equal(utcBillingPeriod(new Date("2027-01-01T00:00:00Z")), "2027-01");
  });

  it("keeps a Polar external_id stable for the same extra-number period", () => {
    assert.equal(
      extraNumberIdempotencyKey("user-1", "2026-12"),
      extraNumberIdempotencyKey("user-1", "2026-12")
    );
    assert.notEqual(
      extraNumberIdempotencyKey("user-1", "2026-12"),
      extraNumberIdempotencyKey("user-1", "2027-01")
    );
  });

  it("keys call and meeting Polar events by the source id", () => {
    assert.equal(
      callMinutesIdempotencyKey("call-1"),
      "yed.call_minutes:call-1"
    );
    assert.equal(
      meetingMinutesIdempotencyKey("meet-1"),
      "yed.meeting_minutes:meet-1"
    );
  });

  it("keys browser and catalog Polar events so a retry reuses the same id", () => {
    assert.equal(
      browserMinutesIdempotencyKey("user-1", 1_700_000),
      "yed.browser_minutes:user-1:1700000"
    );
    assert.equal(
      catalogOverageIdempotencyKey("src-1"),
      "yed.catalog_overage_cents:src-1"
    );
  });
});
