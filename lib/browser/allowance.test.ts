import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BROWSER_HOURS,
  browserMinutesFor,
  formatBrowserTime,
  shouldCountBrowserMinute,
} from "./allowance";

describe("browser allowance", () => {
  it("keeps each plan inside its published browser credit at $0.06 an hour", () => {
    assert.equal(BROWSER_HOURS.starter, 80);
    assert.equal(BROWSER_HOURS.growth, 250);
    assert.equal(BROWSER_HOURS.business, 500);
    assert.ok(80 * 0.06 <= 5);
    assert.ok(250 * 0.06 <= 15);
    assert.ok(500 * 0.06 <= 30);
    assert.equal(browserMinutesFor("starter"), 4800);
  });

  it("counts a new minute only after sixty seconds", () => {
    assert.equal(shouldCountBrowserMinute(null, 1000), true);
    assert.equal(shouldCountBrowserMinute(1000, 30_000), false);
    assert.equal(shouldCountBrowserMinute(1000, 61_000), true);
  });

  it("reads minutes back as hours and minutes", () => {
    assert.equal(formatBrowserTime(1), "1m");
    assert.equal(formatBrowserTime(80), "1h 20m");
    assert.equal(formatBrowserTime(4800), "80h");
  });
});
