import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BROWSER_HOURS,
  browserMinutesFor,
  canDebitBrowserMinute,
  formatBrowserTime,
  shouldCountBrowserMinute,
} from "./allowance";

describe("browser allowance", () => {
  it("credits a slice of the plan, not a browser-only hour pool", () => {
    assert.equal(BROWSER_HOURS.starter, 10);
    assert.equal(BROWSER_HOURS.growth, 30);
    assert.equal(BROWSER_HOURS.business, 60);
    assert.ok(BROWSER_HOURS.starter < 100);
    assert.ok(BROWSER_HOURS.business < 500);
    assert.equal(browserMinutesFor("starter"), 600);
    assert.equal(browserMinutesFor(null), 600);
  });

  it("debits a new minute only while credit remains", () => {
    assert.equal(canDebitBrowserMinute(599, "starter"), true);
    assert.equal(canDebitBrowserMinute(600, "starter"), false);
    assert.equal(canDebitBrowserMinute(600, "growth"), true);
  });

  it("counts a new minute only after sixty seconds", () => {
    assert.equal(shouldCountBrowserMinute(null, 1000), true);
    assert.equal(shouldCountBrowserMinute(1000, 30_000), false);
    assert.equal(shouldCountBrowserMinute(1000, 61_000), true);
  });

  it("reads minutes back as hours and minutes", () => {
    assert.equal(formatBrowserTime(1), "1m");
    assert.equal(formatBrowserTime(80), "1h 20m");
    assert.equal(formatBrowserTime(600), "10h");
  });
});
