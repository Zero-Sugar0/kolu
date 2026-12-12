import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  changeIsGood,
  changeLabel,
  formatDuration,
  formatMoney,
  percentChange,
  sparklinePoints,
} from "@/lib/dashboard/format";

describe("percentChange", () => {
  it("compares with the previous period, and is null when there was none", () => {
    assert.equal(percentChange(12, 10), 20);
    assert.equal(percentChange(5, 10), -50);
    assert.equal(percentChange(4, 0), null);
    assert.equal(percentChange(0, 0), 0);
  });
});

describe("changeLabel and changeIsGood", () => {
  it("labels the change and knows whether it is good for the metric", () => {
    assert.equal(changeLabel(20), "+20%");
    assert.equal(changeLabel(-4.5), "−4.5%");
    assert.equal(changeLabel(null), "new");
    assert.equal(changeIsGood(20, true), true);
    assert.equal(changeIsGood(20, false), false);
    assert.equal(changeIsGood(0, true), null);
  });
});

describe("money and duration", () => {
  it("shows money to the cent, and tiny amounts as under a cent", () => {
    assert.equal(formatMoney(12.5), "$12.50");
    assert.equal(formatMoney(0.004), "< $0.01");
  });

  it("shows seconds, then minutes", () => {
    assert.equal(formatDuration(42), "42 sec");
    assert.equal(formatDuration(150), "2.5 min");
  });
});

describe("sparklinePoints", () => {
  it("draws a flat line for a flat or empty series, and stays in the box", () => {
    assert.equal(sparklinePoints([]), "");
    assert.match(sparklinePoints([3, 3, 3]), /,16\.0/);
    const points = sparklinePoints([0, 10], 100, 20).split(" ");
    assert.equal(points[0], "0.0,20.0");
    assert.equal(points[1], "100.0,0.0");
  });
});
